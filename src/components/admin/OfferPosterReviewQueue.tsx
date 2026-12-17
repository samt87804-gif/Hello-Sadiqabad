import React,{useCallback,useEffect,useRef,useState} from 'react';
import {getSupabaseClient} from '../../lib/supabase';
import {useRealtimeRefreshKey} from '../../hooks/useRealtimeRefreshKey';
import {Badge,Card} from '../ui/Surface';
import {Button} from '../ui/Button';
import {Input} from '../ui/FormFields';
import {ImageWithFallback} from '../ui/ImageWithFallback';
import {useToast} from '../ui/Toast';

interface PosterItem{
 id:string;business_id:string;offer_id:string;bucket_id:string|null;storage_path:string|null;
 file_size_bytes:number;status:string;created_at:string;offer_title:string;business_name:string;image_url:string|null;preview_url?:string;
}
function formatPosterTimestamp(value:string):string{
 const date=new Date(value);if(Number.isNaN(date.getTime()))return 'Unknown';
 return new Intl.DateTimeFormat('en-PK',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'medium'}).format(date)+' PKT';
}
export function OfferPosterReviewQueue(){
 const{showToast}=useToast();const[items,setItems]=useState<PosterItem[]>([]);const[notes,setNotes]=useState<Record<string,string>>({});
 const[loading,setLoading]=useState(true);const[busyId,setBusyId]=useState('');const[loadError,setLoadError]=useState('');
 const previewUrls=useRef<string[]>([]);const refreshKey=useRealtimeRefreshKey(['business_media_assets','offers','businesses']);
 const reload=useCallback(async()=>{
  const client=getSupabaseClient();if(!client){setItems([]);setLoading(false);setLoadError('Live Admin session required.');return;}
  setLoading(true);setLoadError('');previewUrls.current.forEach((u)=>URL.revokeObjectURL(u));previewUrls.current=[];
  try{
   const{data:assets,error}=await client.from('business_media_assets').select('id,business_id,offer_id,bucket_id,storage_path,file_size_bytes,status,created_at')
    .eq('media_field','offer').not('offer_id','is',null).in('status',['pending_review','approved_pending_promotion','approved_published']).order('created_at',{ascending:true}).limit(100);
   if(error)throw error;const rows=assets??[];
   const offerIds=[...new Set(rows.flatMap((r)=>r.offer_id?[r.offer_id]:[]))];const businessIds=[...new Set(rows.flatMap((r)=>r.business_id?[r.business_id]:[]))];
   const[offers,businesses]=await Promise.all([
    offerIds.length?client.from('offers').select('id,title,business_id,image_url').in('id',offerIds):Promise.resolve({data:[],error:null}),
    businessIds.length?client.from('businesses').select('id,name_en').in('id',businessIds):Promise.resolve({data:[],error:null}),
   ]);
   if(offers.error)throw offers.error;if(businesses.error)throw businesses.error;
   const offerMap=new Map((offers.data??[]).map((r)=>[r.id,r]));const businessMap=new Map((businesses.data??[]).map((r)=>[r.id,r]));
   const base:PosterItem[]=rows.flatMap((r)=>{
    if(!r.offer_id||!r.business_id)return[];
    return[{id:r.id,business_id:r.business_id,offer_id:r.offer_id,bucket_id:r.bucket_id,storage_path:r.storage_path,
     file_size_bytes:Number(r.file_size_bytes??0),status:r.status,created_at:r.created_at,
     offer_title:offerMap.get(r.offer_id)?.title??'Offer details unavailable',
     business_name:businessMap.get(r.business_id)?.name_en??'Business details unavailable',
     image_url:offerMap.get(r.offer_id)?.image_url??null}];
   });
   setItems(base);
   const pending=base.filter((i)=>i.status==='pending_review'&&i.bucket_id==='sadiqabad-media-private');
   const previews:Array<{id:string;url:string|undefined}>=[];
   for(let offset=0;offset<pending.length;offset+=4){
    const batch=pending.slice(offset,offset+4);
    const results=await Promise.all(batch.map(async(i)=>{
     try{
      const{data:p,error:pe}=await client.functions.invoke('review-business-media',{body:{asset_id:i.id,action:'preview'}});
      if(pe||!p?.ok||typeof p.capability!=='string'||typeof p.preview_url!=='string')throw new Error('Preview authorization failed');
      const response=await fetch(p.preview_url,{method:'POST',headers:{'X-Media-Capability':p.capability}});
      if(!response.ok)throw new Error('Private preview failed');const url=URL.createObjectURL(await response.blob());previewUrls.current.push(url);return{id:i.id,url};
     }catch{return{id:i.id,url:undefined};}
    }));
    previews.push(...results);
   }
   const previewMap=new Map(previews.map((p)=>[p.id,p.url] as const));setItems((cur)=>cur.map((i)=>({...i,preview_url:previewMap.get(i.id)})));
  }catch(e){const msg=e instanceof Error?e.message:'Offer poster queue could not be loaded.';setLoadError(msg);showToast(msg,'error');}
  finally{setLoading(false);}
 },[showToast]);
 useEffect(()=>{void reload();return()=>{previewUrls.current.forEach((u)=>URL.revokeObjectURL(u));previewUrls.current=[];};},[reload]);
 useEffect(()=>{if(refreshKey>0)void reload();},[refreshKey,reload]);
 const review=async(id:string,action:'approved_published'|'rejected'|'unpublished')=>{
  const client=getSupabaseClient();if(!client||busyId)return;
  if(action==='unpublished'&&!window.confirm('Is published Offer poster ko unpublish karke replacement upload ki ijazat dein?'))return;
  setBusyId(id);
  try{
   const{data,error}=await client.functions.invoke('review-business-media',{body:{asset_id:id,action,admin_note:notes[id]??''}});
   if(error||!data?.ok)throw error??new Error(data?.error||'Poster review failed.');
   showToast(action==='approved_published'?(data.status==='approved_pending_promotion'?'Poster approved; publication is waiting for business/plan eligibility.':'Offer poster approved and published.'):action==='unpublished'?'Poster unpublished. Owner ab replacement submit kar sakta hai.':'Offer poster rejected and kept private.','success');
   await reload();
  }catch(e){showToast(e instanceof Error?e.message:'Poster review failed.','error');}finally{setBusyId('');}
 };
 return <div className="space-y-3">
  <div className="flex items-center justify-between gap-3"><div><h3 className="text-base font-bold text-on-surface">Existing Offer Poster Review</h3><p className="text-xs text-on-surface-variant mt-1">Pending standalone posters are reviewed here; posters submitted with a pending Offer are reviewed on that Offer request card. Published posters can also be unpublished here so the Owner can submit a replacement.</p></div><Button size="sm" variant="outline" disabled={loading||Boolean(busyId)} onClick={()=>void reload()}>Refresh</Button></div>
  {loadError&&<Card className="p-3 text-xs text-error">{loadError}</Card>}
  {loading?<Card className="p-5 text-sm text-on-surface-variant">Loading pending offer posters…</Card>:items.length===0?<Card className="p-6 text-center text-sm text-on-surface-variant">No offer posters are waiting for review.</Card>:
   items.map((i)=><Card key={i.id} className="p-4 grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4">
    <div className="min-h-36 rounded-xl bg-surface-container-low overflow-hidden flex items-center justify-center">
     {i.preview_url?<ImageWithFallback src={i.preview_url} alt={i.offer_title+' private poster preview'} className="w-full h-44 object-contain"/>:i.status==='approved_published'&&i.image_url?<ImageWithFallback src={i.image_url} alt={i.offer_title+' published poster'} className="w-full h-44 object-contain" fallbackLabel="Published poster unavailable"/>:<p className="p-3 text-xs text-on-surface-variant text-center">Private image preview unavailable. Do not approve until it can be inspected.</p>}
    </div>
    <div className="space-y-3 min-w-0">
     <div className="flex items-center justify-between gap-2 flex-wrap"><div><p className="text-sm font-bold text-on-surface">{i.offer_title}</p><p className="text-xs text-on-surface-variant">{i.business_name}</p></div><Badge variant={i.status==='pending_review'?'warning':'neutral'}>{i.status.replaceAll('_',' ')}</Badge></div>
     <p className="text-[11px] text-on-surface-variant">Uploaded {formatPosterTimestamp(i.created_at)} · {(i.file_size_bytes/1024).toFixed(0)} KB · Private until approval</p>
     {i.status==='pending_review'?<><Input label="Optional Admin note" value={notes[i.id]??''} onChange={(e)=>setNotes((c)=>({...c,[i.id]:e.target.value}))}/><div className="flex flex-wrap gap-2">
      <Button size="sm" disabled={!i.preview_url||Boolean(busyId)} loading={busyId===i.id} onClick={()=>void review(i.id,'approved_published')}>Approve &amp; Publish</Button>
      <Button size="sm" variant="danger" disabled={Boolean(busyId)} onClick={()=>void review(i.id,'rejected')}>Reject poster</Button>
     </div></>:i.status==='approved_published'?<Button size="sm" variant="danger" disabled={Boolean(busyId)} loading={busyId===i.id} onClick={()=>void review(i.id,'unpublished')}>Unpublish &amp; allow replacement</Button>:<p className="text-xs text-on-surface-variant">Already approved; waiting for eligibility-based promotion. No further review action is available.</p>}
    </div>
   </Card>)}
 </div>;
}
