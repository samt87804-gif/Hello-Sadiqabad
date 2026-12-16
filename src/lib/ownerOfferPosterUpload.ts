import { getSupabaseClient } from './supabase';
import { compressImageFile } from './imageCompression';

export async function uploadOwnerOfferPoster(businessId: string, offerId: string, source: File): Promise<string> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Live Owner session required to upload an offer poster.');
  if (!businessId || !offerId) throw new Error('Offer and business details are required.');
  if (!['image/jpeg','image/png','image/webp','image/avif'].includes(source.type) || source.size <= 0 || source.size > 15 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG, WebP or AVIF image no larger than 15 MB.');
  }
  let cleanupCapability: string | null = null;
  try {
    const compressed = await compressImageFile(source,{maxDimension:1600,quality:0.80,maxInputBytes:15*1024*1024,maxOutputBytes:5*1024*1024});
    if (compressed.compressedBytes >= compressed.originalBytes || compressed.file.type !== 'image/webp' || compressed.file.size > 5*1024*1024) {
      throw new Error('Poster must convert to WebP, be smaller than the original and no larger than 5 MB.');
    }
    const {data:authorization,error:authorizationError}=await client.functions.invoke('create-business-media-upload',{
      body:{mode:'owner_change',business_id:businessId,offer_id:offerId,media_field:'offer',mime_type:compressed.file.type,file_size_bytes:compressed.file.size},
    });
    const r2=authorization?.data?.r2;
    if(authorizationError||!authorization?.ok||typeof r2?.path!=='string'||typeof r2?.capability!=='string'||
      typeof r2?.cleanup_capability!=='string'||r2.upload_url!=='/api/media/upload'){
      throw new Error(authorization?.error||authorizationError?.message||'Secure offer poster upload could not be prepared.');
    }
    cleanupCapability=r2.cleanup_capability;
    const uploadResponse=await fetch(r2.upload_url,{method:'POST',headers:{'Content-Type':compressed.file.type,'X-Media-Capability':r2.capability},body:compressed.file});
    const uploadResult=await uploadResponse.json().catch(()=>null);
    if(!uploadResponse.ok||uploadResult?.ok!==true||uploadResult?.data?.object_key!==r2.path){
      throw new Error(uploadResult?.error||'Offer poster could not be uploaded to private R2 storage.');
    }
    const {data:assetId,error:requestError}=await client.rpc('request_business_offer_poster',{
      p_business_id:businessId,p_offer_id:offerId,p_storage_path:r2.path,p_mime_type:compressed.file.type,p_file_size_bytes:compressed.file.size,
    });
    if(requestError||!assetId)throw requestError??new Error('Offer poster request could not be recorded.');
    cleanupCapability=null;return assetId as string;
  }catch(error){
    if(cleanupCapability){
      try{
        const cleanupResponse=await fetch('/api/media/ops',{method:'POST',headers:{'X-Media-Capability':cleanupCapability}});
        if(!cleanupResponse.ok)throw new Error('Temporary poster cleanup was not confirmed.');
      }catch{
        throw new Error((error instanceof Error?error.message:'Offer poster upload failed.')+' Temporary poster cleanup could not be confirmed; Admin support se rabta karein.');
      }
    }
    throw error;
  }
}
