import { createClient } from "npm:@supabase/supabase-js@2";

const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceRoleKey) throw new Error("Missing Supabase service configuration");
const db = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });

function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
async function readJsonObject(req: Request, maxBytes = 12_288): Promise<Record<string,unknown>|null> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > maxBytes) { await req.body?.cancel(); return null; }
  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } catch { return null; }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string,unknown> : null;
  } catch { return null; }
}

const STORE_CHECKOUT_LAUNCH_ENABLED = false;

const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);

function reply(req: Request, data: unknown, status = 200) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowedOrigins.includes(origin)) return Response.json({ ok: false, error: "Request could not be processed" }, { status: 403 });
  const headers: Record<string,string> = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "authorization, x-client-info, apikey, content-type";
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    headers["Vary"] = "Origin";
  }
  return Response.json(data, { status, headers });
}
async function hmac(value: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(serviceRoleKey!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2,"0")).join("");
}
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2,"0")).join("");
}
function validText(value: unknown, min: number, max: number): value is string {
  return typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
}
async function limited(key: string, limit: number, seconds: number) {
  const { data, error } = await db.rpc("check_rate_limit", { p_key: key, p_limit: limit, p_window_seconds: seconds });
  return !error && data === true;
}

function readBearer(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.toLowerCase().startsWith("bearer ") ? trimmed.slice(7).trim() || null : null;
}

async function createPhase6QaOrder(req: Request, body: Record<string, unknown>) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowedOrigins.includes(origin)) return reply(req, { ok: false, error: "Request could not be processed" }, 403);
  if (Object.keys(body).length !== 1 || body.qa_test_mode !== true) {
    return reply(req, { ok: false, error: "Invalid QA request" }, 400);
  }
  const apiKey = req.headers.get("apikey") ?? "";
  if (!apiKey.startsWith("sb_publishable_")) return reply(req, { ok: false, error: "Request could not be processed" }, 401);
  const accessToken = readBearer(req.headers.get("authorization"));
  if (!accessToken) return reply(req, { ok: false, error: "Super Admin authentication required" }, 401);
  const { data: auth, error: authError } = await db.auth.getUser(accessToken);
  if (authError || !auth.user) return reply(req, { ok: false, error: "Super Admin authentication required" }, 401);
  const { data: profile, error: profileError } = await db.from("profiles")
    .select("role,is_active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.role !== "super_admin" || profile.is_active !== true) {
    return reply(req, { ok: false, error: "Super Admin access required" }, 403);
  }
  const adminHash = await hmac("phase6-qa-create-order:" + auth.user.id);
  if (!await limited("phase6-qa-create-order:" + adminHash, 2, 3600)) {
    return reply(req, { ok: false, error: "Phase 6 QA order limit reached. Try again later." }, 429);
  }

  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of tokenBytes) binary += String.fromCharCode(byte);
  const guestToken = btoa(binary).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
  const tokenHash = await sha256(guestToken);
  const requestData = {
    business_id: "a483c7b6-0eae-4172-b724-56279216da51",
    items: [{ product_id: "6f6a5d1b-7c31-4f25-9a3b-2c7e1d8a5f40", variant_id: null, quantity: 1 }],
    customer_name: "QA PH6 Synthetic Guest",
    phone_e164: "+923000000000",
    delivery_address: "QA ONLY - Phase 6 synthetic test. DO NOT DELIVER.",
    area_id: "9b8d6fc5-36f4-4209-9bd5-7a5d04e6adcd",
    payment_method: "bank_transfer",
  };
  const requestHash = await sha256(JSON.stringify(requestData));
  const { data: order, error } = await db.rpc("phase6_qa_create_guest_store_order", {
    p_idempotency_key: crypto.randomUUID(),
    p_guest_token_hash: tokenHash,
    p_request_hash: requestHash,
  });
  if (error || !order) {
    return reply(req, { ok: false, error: "Synthetic guest order could not be created. Check the QA fixture and business eligibility." }, 409);
  }
  return reply(req, { ok: true, order, guest_access_token: guestToken, qa_test: true });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return reply(req, { ok: true });
  if (req.method !== "POST") return reply(req, { ok: false, error: "Request could not be processed" }, 405);
  if (!STORE_CHECKOUT_LAUNCH_ENABLED) {
    const qaBody = await readJsonObject(req, 12_288);
    if (!qaBody || qaBody.qa_test_mode !== true) {
      return reply(req, { ok: false, error: "Guest checkout is not open yet." }, 503);
    }
    try {
      return await createPhase6QaOrder(req, qaBody);
    } catch {
      return reply(req, { ok: false, error: "Phase 6 QA order could not be created." }, 500);
    }
  }
  try {
    const apiKey = req.headers.get("apikey") ?? "";
    if (!apiKey.startsWith("sb_publishable_")) return reply(req, { ok: false, error: "Request could not be processed" }, 401);
    const body = await readJsonObject(req, 12_288);
    if (!body || body.website_hp) return reply(req, { ok: false, error: "Invalid checkout request" }, 400);

    if (!isValidUuid(body.business_id) || !isValidUuid(body.area_id) ||
        !isValidUuid(body.idempotency_key) ||
        !validText(body.guest_access_token, 43, 43) ||
        !/^[A-Za-z0-9_-]{43}$/.test(String(body.guest_access_token)) ||
        !validText(body.customer_name, 2, 100) ||
        !validText(body.phone, 10, 20) ||
        !validText(body.delivery_address, 8, 500) ||
        !["bank_transfer","jazzcash","easypaisa","cod"].includes(String(body.payment_method)) ||
        !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
      return reply(req, { ok: false, error: "Checkout details are invalid or incomplete" }, 400);
    }

    const digits = body.phone.replace(/[^0-9]/g, "");
    const phone = digits.startsWith("92") && digits.length === 12 ? "+" + digits :
      digits.startsWith("03") && digits.length === 11 ? "+92" + digits.slice(1) :
      digits.length === 10 && digits.startsWith("3") ? "+92" + digits : "";
    if (!/^[+]923[0-9]{9}$/.test(phone)) return reply(req, { ok: false, error: "Enter a valid Pakistani mobile number" }, 400);

    const items: Array<{product_id:string;variant_id:string|null;quantity:number}> = [];
    const seen = new Set<string>();
    for (const raw of body.items) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return reply(req, { ok:false,error:"Invalid cart item" },400);
      const item = raw as Record<string,unknown>;
      if (!isValidUuid(item.product_id) ||
          !(item.variant_id === null || item.variant_id === undefined || isValidUuid(item.variant_id)) ||
          !Number.isInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 99) {
        return reply(req, { ok:false,error:"Invalid cart item" },400);
      }
      const key = item.product_id + ":" + (item.variant_id ?? "");
      if (seen.has(key)) return reply(req, { ok:false,error:"Duplicate cart items are not allowed" },400);
      seen.add(key);
      items.push({ product_id:item.product_id, variant_id:typeof item.variant_id === "string" ? item.variant_id : null, quantity:Number(item.quantity) });
    }

    const ip = req.headers.get("cf-connecting-ip");
    if (!ip || ip.length > 128) return reply(req, { ok:false,error:"Checkout is temporarily unavailable" },429);
    const [ipHash, phoneHash, tokenHash] = await Promise.all([
      hmac("store-order-ip:" + ip),
      hmac("store-order-phone:" + phone),
      sha256(String(body.guest_access_token)),
    ]);
    const [ipAllowed, phoneAllowed] = await Promise.all([
      limited("store-order:ip:" + ipHash, 12, 3600),
      limited("store-order:phone:" + phoneHash, 4, 86400),
    ]);
    if (!ipAllowed || !phoneAllowed) return reply(req, { ok:false,error:"Too many checkout attempts. Please try again later." },429);

    const requestData = {
      business_id: body.business_id, items, customer_name: body.customer_name.trim(),
      phone_e164: phone, delivery_address: body.delivery_address.trim(),
      area_id: body.area_id, payment_method: body.payment_method,
    };
    const requestHash = await sha256(JSON.stringify(requestData));
    const { data, error } = await db.rpc("create_guest_store_order", {
      p_business_id: body.business_id,
      p_items: items,
      p_customer_name: requestData.customer_name,
      p_phone_e164: phone,
      p_delivery_address: requestData.delivery_address,
      p_area_id: body.area_id,
      p_payment_method: body.payment_method,
      p_idempotency_key: body.idempotency_key,
      p_guest_token_hash: tokenHash,
      p_request_hash: requestHash,
    });
    if (error) {
      const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 :
        error.code === "23505" ? 409 : error.code === "22023" ? 400 : 503;
      return reply(req, { ok:false,error:
        status === 400 ? "Checkout details could not be verified." :
        status === 403 ? "This business or payment method is not available." :
        status === 404 ? "This business is not available for checkout." :
        status === 409 ? "This checkout was already submitted with different details." :
        "Checkout could not be completed. Please try again." },status);
    }
    return reply(req, { ok:true, order:data, guest_access_token:body.guest_access_token });
  } catch {
    return reply(req, { ok:false,error:"Checkout could not be completed. Please try again." },500);
  }
});
