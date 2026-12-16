import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";

const supabaseUrl=Deno.env.get("SUPABASE_URL");
const serviceRoleKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if(!supabaseUrl||!serviceRoleKey)throw new Error("Missing Supabase service configuration");
const db=createClient(supabaseUrl,serviceRoleKey,{auth:{persistSession:false,autoRefreshToken:false}});
const allowedOrigins=(Deno.env.get("ALLOWED_ORIGINS")??"https://hello-sadiqabad-2bs.pages.dev,https://hellosadiqabad.com,https://www.hellosadiqabad.com,http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173")
 .split(",").map(value=>value.trim()).filter(Boolean);
const MAX_COMPRESSED_BYTES=4*1024*1024;
const UUID_PATTERN=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function response(req:Request,data:unknown,status=200){
 const origin=req.headers.get("origin")??"";
 if(origin&&!allowedOrigins.includes(origin))return Response.json({ok:false,error:"Origin not allowed"},{status:403});
 return Response.json(data,{status,headers:{"Access-Control-Allow-Origin":origin||allowedOrigins[0],"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"no-store"}});
}
async function readJsonObject(req:Request):Promise<Record<string,unknown>|null>{
 const declared=Number(req.headers.get("content-length")??0);
 if(declared>4096){await req.body?.cancel();return null;}
 const reader=req.body?.getReader();if(!reader)return null;
 const chunks:Uint8Array[]=[];let total=0;
 try{while(true){const{done,value}=await reader.read();if(done)break;if(!value)continue;total+=value.byteLength;if(total>4096){await reader.cancel();return null;}chunks.push(value);}}
 catch{return null;}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 try{const value:unknown=JSON.parse(new TextDecoder().decode(bytes));return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:null;}catch{return null;}
}
function bearer(header:string|null):string|null{if(!header)return null;const value=header.trim();return value.toLowerCase().startsWith("bearer ")?value.slice(7).trim()||null:null;}
async function hash(value:string):Promise<string>{const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");}
async function limited(key:string,limit:number,seconds:number):Promise<boolean>{const{data,error}=await db.rpc("check_rate_limit",{p_key:key,p_limit:limit,p_window_seconds:seconds});return !error&&data===true;}
function isAuthorizedGovernmentSchemesAdmin(value:unknown):boolean{
 if(!value||typeof value!=="object")return false;
 const row=value as Record<string,unknown>,permissions=row.permissions;
 if(row.is_active!==true||(row.role!=="super_admin"&&row.role!=="staff"))return false;
 return row.role==="super_admin"||(Array.isArray(permissions)&&permissions.includes("government_schemes.manage"));
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return response(req,{ok:true});
 if(req.method!=="POST")return response(req,{ok:false,error:"Method not allowed"},405);
 try{
  const body=await readJsonObject(req);
  if(!body||body.action!=="upload")return response(req,{ok:false,error:"Invalid Government Schemes poster upload request"},400);
  const token=bearer(req.headers.get("authorization"));
  if(!token)return response(req,{ok:false,error:"Admin authentication is required"},401);
  const{data:auth,error:authError}=await db.auth.getUser(token);
  if(authError||!auth.user)return response(req,{ok:false,error:"Admin session is invalid or expired"},401);
  const userDb=createClient(supabaseUrl,serviceRoleKey,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
  const{data:permissionData,error:permissionError}=await userDb.rpc("my_permissions");
  if(permissionError||!isAuthorizedGovernmentSchemesAdmin(permissionData))return response(req,{ok:false,error:"You do not have permission to upload Government Schemes posters"},403);
  const mime=body.mime_type,size=Number(body.file_size_bytes);
  if(mime!=="image/webp"||!Number.isInteger(size)||size<=0||size>MAX_COMPRESSED_BYTES)return response(req,{ok:false,error:"Only compressed WebP Government Schemes posters up to 4 MB are accepted"},400);
  const ip=req.headers.get("cf-connecting-ip")??req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()??"";
  if(ip&&!await limited("admin-government-scheme-poster:ip:"+await hash(ip),60,3600))return response(req,{ok:false,error:"Too many Government Schemes poster uploads. Please try again later."},429);
  if(!await limited("admin-government-scheme-poster:user:"+await hash(auth.user.id),60,3600))return response(req,{ok:false,error:"Too many Government Schemes poster uploads. Please try again later."},429);
  if(!UUID_PATTERN.test(auth.user.id))return response(req,{ok:false,error:"Admin account identity is invalid"},403);
  const objectKey="government-schemes/"+auth.user.id+"/"+crypto.randomUUID()+".webp";
  const upload=await issueR2MediaCapability(db,{operation:"upload",bucketScope:"public",objectKey,contentType:"image/webp",expectedSizeBytes:size,createdBy:auth.user.id,metadata:{workflow:"admin_government_scheme_poster"}});
  const cleanup=await issueR2MediaCapability(db,{operation:"delete_public",bucketScope:"public",objectKey,createdBy:auth.user.id,metadata:{workflow:"admin_government_scheme_poster_upload_cleanup"}});
  return response(req,{ok:true,data:{path:objectKey,capability:upload.token,cleanup_capability:cleanup.token,upload_url:"/api/media/upload",cleanup_url:"/api/media/ops"}},201);
 }catch{return response(req,{ok:false,error:"Could not prepare a secure Government Schemes poster upload"},500);}
});
