import { createClient } from "npm:@supabase/supabase-js@2";
const SUPABASE_URL=Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if(!SUPABASE_URL||!SERVICE_ROLE_KEY)throw new Error("Missing Supabase service configuration");
const db=createClient(SUPABASE_URL,SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const allowedOrigins=(Deno.env.get("ALLOWED_ORIGINS")??"https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173")
 .split(",").map(v=>v.trim()).filter(Boolean);
function reply(req:Request,data:unknown,status=200){
 const origin=req.headers.get("origin")??"";
 if(origin&&!allowedOrigins.includes(origin))return Response.json({ok:false,error:"Origin not allowed"},{status:403});
 return Response.json(data,{status,headers:{"Access-Control-Allow-Origin":origin||allowedOrigins[0],
  "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
function bearer(value:string|null){if(!value)return null;const v=value.trim();return v.toLowerCase().startsWith("bearer ")?v.slice(7).trim()||null:null;}
function isUuid(v:unknown):v is string{return typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);}
async function readBody(req:Request,max=4096):Promise<Record<string,unknown>|null>{
 const declared=Number(req.headers.get("content-length")??0);if(declared>max){await req.body?.cancel();return null;}
 const reader=req.body?.getReader();if(!reader)return null;const chunks:Uint8Array[]=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(!value)continue;total+=value.byteLength;if(total>max){await reader.cancel();return null;}chunks.push(value);}}catch{return null;}
 const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength;}
 try{const parsed:unknown=JSON.parse(new TextDecoder().decode(bytes));return parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?parsed as Record<string,unknown>:null;}catch{return null;}
}
function isFilter(v:unknown,values:string[]){return v===undefined||v===null||v===""||(typeof v==="string"&&values.includes(v));}
const paymentStates=["awaiting_proof","pending_verification","verified","rejected","cash_due","cash_received"];
const fulfilmentStates=["pending","accepted","processing","ready","out_for_delivery","completed","cancelled"];
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return reply(req,{ok:true});
 if(req.method!=="POST")return reply(req,{ok:false,error:"Method not allowed"},405);
 try{
  const apiKey=req.headers.get("apikey")??"";if(!apiKey.startsWith("sb_publishable_"))return reply(req,{ok:false,error:"A valid project API key is required"},401);
  const token=bearer(req.headers.get("authorization"));if(!token)return reply(req,{ok:false,error:"Authentication required"},401);
  const {data:auth,error:authError}=await db.auth.getUser(token);if(authError||!auth.user)return reply(req,{ok:false,error:"Authentication required"},401);
  const {data:profile,error:profileError}=await db.from("profiles").select("role,is_active").eq("id",auth.user.id).maybeSingle();
  if(profileError||profile?.role!=="super_admin"||profile.is_active!==true)return reply(req,{ok:false,error:"Super Admin access required"},403);
  const body=await readBody(req);if(!body)return reply(req,{ok:false,error:"Invalid request body"},400);
  if(body.action==="list"){
   if(!isFilter(body.payment_status,paymentStates)||!isFilter(body.fulfillment_status,fulfilmentStates)||
      (body.business_id!==undefined&&body.business_id!==null&&body.business_id!==""&&!isUuid(body.business_id))){
    return reply(req,{ok:false,error:"Invalid order filters"},400);
   }
   const limit=Number.isInteger(body.limit)?Math.max(1,Math.min(100,Number(body.limit))):50;
   const offset=Number.isInteger(body.offset)?Math.max(0,Math.min(10000,Number(body.offset))):0;
   const {data,error}=await db.rpc("admin_list_store_orders",{
    p_admin_id:auth.user.id,p_business_id:isUuid(body.business_id)?body.business_id:null,
    p_payment_status:typeof body.payment_status==="string"&&body.payment_status?body.payment_status:null,
    p_fulfillment_status:typeof body.fulfillment_status==="string"&&body.fulfillment_status?body.fulfillment_status:null,
    p_limit:limit,p_offset:offset,
   });
   if(error)return reply(req,{ok:false,error:"Order inspection could not be loaded."},503);
   return reply(req,{ok:true,orders:Array.isArray(data)?data:[]});
  }
  if(body.action==="detail"){
   if(!isUuid(body.order_id))return reply(req,{ok:false,error:"Invalid order identifier"},400);
   const {data,error}=await db.rpc("admin_get_store_order_detail",{p_admin_id:auth.user.id,p_order_id:body.order_id});
   if(error)return reply(req,{ok:false,error:"Order details are not available."},404);
   return reply(req,{ok:true,detail:data});
  }
  return reply(req,{ok:false,error:"This inspection endpoint is read-only."},405);
 }catch{return reply(req,{ok:false,error:"Admin order inspection is temporarily unavailable."},503);}
});
