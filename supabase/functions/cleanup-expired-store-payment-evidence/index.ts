import { processCleanupBatch, type CleanupEvidenceItem } from "./cleanupBatch.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { issueR2MediaCapability } from "../_shared/r2MediaCapability.ts";

const SUPABASE_URL=Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if(!SUPABASE_URL||!SERVICE_ROLE_KEY)throw new Error("Missing Supabase service configuration");
const db=createClient(SUPABASE_URL,SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const MEDIA_API_BASE="https://hellosadiqabad.com/api/media";

Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{
    "Access-Control-Allow-Origin":"https://hellosadiqabad.com",
    "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-cleanup-token",
    "Access-Control-Allow-Methods":"POST","Cache-Control":"no-store",
  }});
  if(req.method!=="POST")return Response.json({ok:false,error:"Method not allowed"},{status:405});
  try{
    const apiKey=req.headers.get("apikey")??"";
    const cleanupToken=req.headers.get("x-cleanup-token")??"";
    if(!apiKey.startsWith("sb_publishable_")||!/^[0-9a-f]{64}$/.test(cleanupToken)){
      return Response.json({ok:false,error:"Cleanup authentication required"},{status:401});
    }
    const {data:authorized,error:authError}=await db.rpc("verify_store_payment_evidence_cleanup_token",{p_token:cleanupToken});
    if(authError||authorized!==true)return Response.json({ok:false,error:"Cleanup authentication required"},{status:403});
    const body=await req.json().catch(()=>({}));
    const qaEvidenceId=typeof body?.qa_evidence_id==="string"&&/^[0-9a-f-]{36}$/i.test(body.qa_evidence_id)?body.qa_evidence_id:null;
    if(body?.qa_evidence_id!==undefined&&!qaEvidenceId){
      return Response.json({ok:false,error:"Invalid QA evidence identifier"},{status:400});
    }
    const limit=Number.isInteger(body?.batch_size)?Math.max(1,Math.min(50,body.batch_size)):25;
    const {data:items,error:claimError}=qaEvidenceId
      ? await db.rpc("claim_qa_store_payment_evidence_for_cleanup",{p_evidence_id:qaEvidenceId})
      : await db.rpc("claim_expired_store_payment_evidence",{p_limit:limit});
    if(claimError||!Array.isArray(items))return Response.json({ok:false,error:"Cleanup batch could not be claimed"},{status:503});
    const summary=await processCleanupBatch(items as CleanupEvidenceItem[],{
      issueDeleteCapability:async(item)=>{
        const capability=await issueR2MediaCapability(db,{
          operation:"delete_private",bucketScope:"private",objectKey:item.object_key,createdBy:null,
          metadata:{
            workflow:"store_payment_evidence_retention",order_id:item.order_id,business_id:item.business_id,evidence_id:item.evidence_id,
            ...(qaEvidenceId===item.evidence_id?{qa_cleanup_test:true,qa_force_delete_failure:body?.qa_force_delete_failure===true}:{}),
          },
        });
        return capability.token;
      },
      deletePrivateObject:async(token)=>{
        const response=await fetch(MEDIA_API_BASE+"/ops",{method:"POST",headers:{"X-Media-Capability":token}});
        const result=await response.json().catch(()=>null);
        return {ok:response.ok&&result?.ok===true};
      },
      finishCleanup:async(evidenceId,success,error)=>{
        const {data:finished,error:finishError}=await db.rpc("finish_store_payment_evidence_cleanup",{
          p_evidence_id:evidenceId,p_success:success,p_error:error,
        });
        return {finished:finished===true,error:finishError};
      },
    });
    return Response.json({ok:true,...summary},{headers:{"Cache-Control":"no-store"}});
  }catch{
    return Response.json({ok:false,error:"Evidence cleanup is temporarily unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
  }
});
