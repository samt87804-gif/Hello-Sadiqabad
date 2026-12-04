import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!SUPABASE_URL || !SERVICE_ROLE_KEY) throw new Error("Missing Supabase service configuration");
const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const MEDIA_API_BASE = "https://hellosadiqabad.com/api/media";
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ??
  "https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173")
  .split(",").map((value) => value.trim()).filter(Boolean);

function reply(req: Request, data: unknown, status = 200) {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowedOrigins.includes(origin)) return Response.json({ ok: false, error: "Origin not allowed" }, { status: 403 });
  return Response.json(data, { status, headers: {
    "Access-Control-Allow-Origin": origin || allowedOrigins[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
  }});
}
function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
function bearer(value: string | null) {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.toLowerCase().startsWith("bearer ") ? trimmed.slice(7).trim() || null : null;
}
async function readBody(req: Request, maxBytes = 4096): Promise<Record<string,unknown>|null> {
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
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest),(byte)=>byte.toString(16).padStart(2,"0")).join("");
}
async function hmac(value: string) {
  const key = await crypto.subtle.importKey("raw",new TextEncoder().encode(SERVICE_ROLE_KEY!),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const sig = await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value));
  return Array.from(new Uint8Array(sig),(byte)=>byte.toString(16).padStart(2,"0")).join("");
}
async function limited(key: string,limit: number,seconds: number) {
  const {data,error}=await db.rpc("check_rate_limit",{p_key:key,p_limit:limit,p_window_seconds:seconds});
  return !error && data===true;
}
async function rateLimit(req: Request,tokenHash: string) {
  const ip=req.headers.get("cf-connecting-ip");
  if(!ip||ip.length>128)return false;
  const [ipHash,tokenKey]=await Promise.all([hmac("store-proof-ip:"+ip),hmac("store-proof-token:"+tokenHash)]);
  const [ipOk,tokenOk]=await Promise.all([
    limited("store-proof:ip:"+ipHash,10,3600),
    limited("store-proof:token:"+tokenKey,4,3600),
  ]);
  return ipOk&&tokenOk;
}
async function guestTokenHash(value: unknown): Promise<string|null> {
  if(typeof value!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(value))return null;
  return await sha256(value);
}
function rpcStatus(error: {code?:string}|null) {
  if(error?.code==="P0002")return 404;
  if(error?.code==="23505")return 409;
  if(error?.code==="22023")return 400;
  if(error?.code==="42501")return 403;
  return 503;
}

Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return reply(req,{ok:true});
  if(req.method!=="POST")return reply(req,{ok:false,error:"Method not allowed"},405);
  try{
    const apiKey=req.headers.get("apikey")??"";
    if(!apiKey.startsWith("sb_publishable_"))return reply(req,{ok:false,error:"A valid project API key is required"},401);
    const body=await readBody(req);
    if(!body)return reply(req,{ok:false,error:"Invalid request body"},400);
    const action=body.action;

    if(action==="create_upload"){
      const tokenHash=await guestTokenHash(body.guest_access_token);
      const orderId=body.order_id;
      const size=body.size_bytes;
      const reference=typeof body.transaction_reference==="string"?body.transaction_reference.trim():"";
      if(!tokenHash||!isUuid(orderId)||!Number.isInteger(size)||Number(size)<1||Number(size)>8*1024*1024||
         reference.length<3||reference.length>100||!/^[A-Za-z0-9][A-Za-z0-9 ._/#-]{2,99}$/.test(reference)){
        return reply(req,{ok:false,error:"Payment proof details are invalid"},400);
      }
      if(!await rateLimit(req,tokenHash))return reply(req,{ok:false,error:"Too many proof attempts. Try again later."},429);
      const evidenceId=crypto.randomUUID();
      const {data:started,error:startError}=await db.rpc("begin_guest_store_payment_proof",{
        p_order_id:orderId,p_evidence_id:evidenceId,p_guest_token_hash:tokenHash,
        p_transaction_reference:reference,p_size_bytes:Number(size),
      });
      if(startError)return reply(req,{ok:false,error:
        rpcStatus(startError)===404?"Order could not be found.":
        rpcStatus(startError)===409?"A proof upload is already in progress.":
        rpcStatus(startError)===400?"Payment proof details are invalid.":
        rpcStatus(startError)===403?"Payment proof is not available for this order.":
        "Payment proof upload could not be started."},rpcStatus(startError));
      const capability=await issueR2MediaCapability(db,{
        operation:"upload",bucketScope:"private",objectKey:started.object_key,
        contentType:"image/webp",expectedSizeBytes:Number(size),createdBy:null,
        metadata:{workflow:"guest_store_payment_proof",order_id:orderId,evidence_id:evidenceId},
      });
      return reply(req,{ok:true,evidence_id:evidenceId,upload_url:MEDIA_API_BASE+"/upload",
        upload_capability:capability.token,expires_at:capability.expiresAt});
    }


    if(action==="retry_upload"){
      const tokenHash=await guestTokenHash(body.guest_access_token);
      if(!tokenHash||!isUuid(body.order_id)||!isUuid(body.evidence_id)){
        return reply(req,{ok:false,error:"Payment proof retry details are invalid"},400);
      }
      if(!await rateLimit(req,tokenHash))return reply(req,{ok:false,error:"Too many proof attempts. Try again later."},429);
      const {data:target,error:targetError}=await db.rpc("get_guest_store_payment_proof_target",{
        p_order_id:body.order_id,p_evidence_id:body.evidence_id,p_guest_token_hash:tokenHash,
      });
      if(targetError)return reply(req,{ok:false,error:"Payment proof upload could not be resumed."},rpcStatus(targetError));
      if(target?.already_submitted)return reply(req,{ok:true,already_uploaded:true,evidence_id:body.evidence_id,payment_status:"pending_verification"});
      if(!target?.object_key||target.content_type!=="image/webp"||!Number.isInteger(target.size_bytes)){
        return reply(req,{ok:false,error:"Payment proof upload is no longer active."},409);
      }
      const inspectCapability=await issueR2MediaCapability(db,{
        operation:"inspect_private",bucketScope:"private",objectKey:target.object_key,createdBy:null,
        metadata:{workflow:"guest_store_payment_proof_retry_check",order_id:body.order_id,evidence_id:body.evidence_id},
      });
      const inspectResponse=await fetch(MEDIA_API_BASE+"/ops",{method:"POST",headers:{"X-Media-Capability":inspectCapability.token}});
      const inspect=await inspectResponse.json().catch(()=>null);
      if(inspectResponse.ok){
        if(!inspect?.ok||inspect.data?.size_bytes!==target.size_bytes||inspect.data?.content_type!=="image/webp"){
          return reply(req,{ok:false,error:"Stored proof image did not match its upload details."},409);
        }
        return reply(req,{ok:true,already_uploaded:true,evidence_id:body.evidence_id});
      }
      if(inspectResponse.status!==404)return reply(req,{ok:false,error:"Stored proof could not be checked. Please retry."},503);
      const capability=await issueR2MediaCapability(db,{
        operation:"upload",bucketScope:"private",objectKey:target.object_key,
        contentType:"image/webp",expectedSizeBytes:target.size_bytes,createdBy:null,
        metadata:{workflow:"guest_store_payment_proof",order_id:body.order_id,evidence_id:body.evidence_id},
      });
      return reply(req,{ok:true,already_uploaded:false,evidence_id:body.evidence_id,
        upload_url:MEDIA_API_BASE+"/upload",upload_capability:capability.token,expires_at:capability.expiresAt});
    }

    if(action==="confirm_upload"){
      const tokenHash=await guestTokenHash(body.guest_access_token);
      if(!tokenHash||!isUuid(body.order_id)||!isUuid(body.evidence_id)){
        return reply(req,{ok:false,error:"Payment proof confirmation is invalid"},400);
      }
      if(!await rateLimit(req,tokenHash))return reply(req,{ok:false,error:"Too many proof attempts. Try again later."},429);
      const {data:target,error:targetError}=await db.rpc("get_guest_store_payment_proof_target",{
        p_order_id:body.order_id,p_evidence_id:body.evidence_id,p_guest_token_hash:tokenHash,
      });
      if(targetError)return reply(req,{ok:false,error:"Payment proof could not be confirmed."},rpcStatus(targetError));
      if(target?.already_submitted)return reply(req,{ok:true,payment_status:"pending_verification",replayed:true});
      if(!target?.object_key||target.content_type!=="image/webp"||!Number.isInteger(target.size_bytes)){
        return reply(req,{ok:false,error:"Uploaded proof could not be verified."},400);
      }
      const inspectCapability=await issueR2MediaCapability(db,{
        operation:"inspect_private",bucketScope:"private",objectKey:target.object_key,createdBy:null,
        metadata:{workflow:"guest_store_payment_proof_confirm",order_id:body.order_id,evidence_id:body.evidence_id},
      });
      const inspectResponse=await fetch(MEDIA_API_BASE+"/ops",{method:"POST",headers:{"X-Media-Capability":inspectCapability.token}});
      const inspect=await inspectResponse.json().catch(()=>null);
      if(!inspectResponse.ok||!inspect?.ok||inspect.data?.size_bytes!==target.size_bytes||inspect.data?.content_type!=="image/webp"){
        return reply(req,{ok:false,error:"Image upload is incomplete or could not be verified. Please retry."},409);
      }
      const {data:confirmed,error:confirmError}=await db.rpc("confirm_guest_store_payment_proof",{
        p_order_id:body.order_id,p_evidence_id:body.evidence_id,
        p_guest_token_hash:tokenHash,p_verified_size_bytes:target.size_bytes,
      });
      if(confirmError)return reply(req,{ok:false,error:"Payment proof could not be submitted. Please retry."},rpcStatus(confirmError));
      return reply(req,{ok:true,payment_status:confirmed.payment_status,replayed:confirmed.replayed===true});
    }

    if(action==="owner_preview"){
      const accessToken=bearer(req.headers.get("authorization"));
      if(!accessToken||!isUuid(body.order_id))return reply(req,{ok:false,error:"Authentication required"},401);
      const {data:auth,error:authError}=await db.auth.getUser(accessToken);
      if(authError||!auth.user)return reply(req,{ok:false,error:"Authentication required"},401);
      const {data:profile,error:profileError}=await db.from("profiles").select("role,is_active").eq("id",auth.user.id).maybeSingle();
      if(profileError||profile?.role!=="owner"||profile.is_active!==true)return reply(req,{ok:false,error:"Active Owner account required"},403);
      const ownerHash=await hmac("store-proof-owner:"+auth.user.id);
      if(!await limited("store-proof:owner-preview:"+ownerHash,30,3600))return reply(req,{ok:false,error:"Too many preview requests. Try later."},429);
      const {data:proof,error:proofError}=await db.rpc("service_role_get_owner_store_payment_proof",{
        p_owner_id:auth.user.id,p_order_id:body.order_id,
      });
      if(proofError||!proof?.object_key)return reply(req,{ok:false,error:"Payment proof is not available for your business."},404);
      const capability=await issueR2MediaCapability(db,{
        operation:"read_private",bucketScope:"private",objectKey:proof.object_key,createdBy:auth.user.id,
        metadata:{workflow:"owner_store_payment_proof_preview",order_id:body.order_id,evidence_id:proof.evidence_id},
      });
      return reply(req,{ok:true,preview_url:MEDIA_API_BASE+"/private",capability:capability.token,
        evidence:{order_id:proof.order_id,order_number:proof.order_number,evidence_id:proof.evidence_id,
          transaction_reference:proof.transaction_reference,submitted_at:proof.submitted_at,
          total_pkr:proof.total_pkr,payment_method:proof.payment_method,size_bytes:proof.size_bytes}});
    }

    if(action==="admin_preview"){
      const accessToken=bearer(req.headers.get("authorization"));
      if(!accessToken||!isUuid(body.order_id))return reply(req,{ok:false,error:"Authentication required"},401);
      const {data:auth,error:authError}=await db.auth.getUser(accessToken);
      if(authError||!auth.user)return reply(req,{ok:false,error:"Authentication required"},401);
      const {data:profile,error:profileError}=await db.from("profiles").select("role,is_active").eq("id",auth.user.id).maybeSingle();
      if(profileError||profile?.role!=="super_admin"||profile.is_active!==true)return reply(req,{ok:false,error:"Super Admin access required"},403);
      const adminHash=await hmac("store-proof-admin:"+auth.user.id);
      if(!await limited("store-proof:admin-preview:"+adminHash,30,3600))return reply(req,{ok:false,error:"Too many preview requests. Try later."},429);
      const {data:proof,error:proofError}=await db.rpc("service_role_get_admin_store_payment_proof",{
        p_admin_id:auth.user.id,p_order_id:body.order_id,
      });
      if(proofError||!proof?.object_key)return reply(req,{ok:false,error:"Payment evidence is not available."},404);
      const capability=await issueR2MediaCapability(db,{
        operation:"read_private",bucketScope:"private",objectKey:proof.object_key,createdBy:auth.user.id,
        metadata:{workflow:"admin_store_payment_proof_preview",order_id:body.order_id,evidence_id:proof.evidence_id},
      });
      return reply(req,{ok:true,preview_url:MEDIA_API_BASE+"/private",capability:capability.token,
        evidence:{order_id:proof.order_id,evidence_id:proof.evidence_id,size_bytes:proof.size_bytes}});
    }
    return reply(req,{ok:false,error:"Unsupported payment proof action"},400);
  }catch{
    return reply(req,{ok:false,error:"Payment proof service is temporarily unavailable."},503);
  }
});
