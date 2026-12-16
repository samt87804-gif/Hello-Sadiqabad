import { createClient } from "npm:@supabase/supabase-js@2";
function extractBearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || null;
}

const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !serviceRoleKey) throw new Error("Missing Supabase service configuration");

const db = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);

function reply(req: Request, data: unknown, status = 200) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowedOrigins.includes(origin)) {
    return Response.json({ ok: false, error: "Origin not allowed" }, { status: 403 });
  }
  return Response.json(data, {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin || allowedOrigins[0],
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
      "Cache-Control": "no-store",
    },
  });
}

async function hasOwnerAccess(userId: string): Promise<boolean> {
  const { data: profile, error: profileError } = await db.from("profiles")
    .select("role,is_active").eq("id", userId).maybeSingle();
  if (profileError || !profile || profile.is_active !== true) return false;
  if (profile.role === "super_admin") return true;
  if (profile.role !== "staff") return false;

  const { data: staff, error: staffError } = await db.from("staff_members")
    .select("staff_types,permissions,is_active").eq("user_id", userId).maybeSingle();
  if (staffError || !staff || staff.is_active !== true) return false;

  const staffTypes = Array.isArray(staff.staff_types) ? staff.staff_types : [];
  const permissions = staff.permissions && typeof staff.permissions === "object" ? staff.permissions : {};
  const override = permissions["owners.create"] ?? permissions["all"];
  const inferred = staffTypes.includes("sales_onboarding");
  return override === true || (override !== false && inferred);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return reply(req, { ok: true });
  if (req.method !== "POST") return reply(req, { ok: false, error: "Method not allowed" }, 405);

  try {
    const token = extractBearerToken(req.headers.get("authorization"));
    if (!token) return reply(req, { ok: false, error: "Unauthorized" }, 401);
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return reply(req, { ok: false, error: "Unauthorized" }, 401);
    if (!await hasOwnerAccess(auth.user.id)) {
      return reply(req, { ok: false, error: "Permission denied" }, 403);
    }

    const { data: owners, error: ownersError } = await db.from("profiles")
      .select("id").eq("role", "owner").limit(2000);
    if (ownersError) throw ownersError;
    const ownerIds = (owners ?? []).map((owner) => owner.id);
    if (ownerIds.length === 0) return reply(req, { ok: true, owners: [] });

    const { data: presence, error: presenceError } = await db.from("owner_presence")
      .select("user_id,last_seen_at").in("user_id", ownerIds);
    if (presenceError) throw presenceError;

    const byOwner = new Map((presence ?? []).map((row) => [row.user_id, row.last_seen_at]));
    return reply(req, {
      ok: true,
      owners: ownerIds.map((ownerId) => ({
        owner_id: ownerId,
        last_seen_at: byOwner.get(ownerId) ?? null,
      })),
    });
  } catch {
    return reply(req, { ok: false, error: "Owner presence could not be loaded" }, 500);
  }
});
