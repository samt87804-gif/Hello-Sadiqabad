import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MessageCircle, Phone, Share2, Store, Tag } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Badge, Card } from '../components/ui/Surface';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';
import { ImageWithFallback } from '../components/ui/ImageWithFallback';
import { useToast } from '../components/ui/Toast';
import { useI18n } from '../lib/i18n';
import { fetchPublicOfferBySlug, type PublicOfferDetail } from '../lib/api';
import type { ProductRow } from '../types/database';
import { useRealtimeRefreshKey } from '../hooks/useRealtimeRefreshKey';
import { buildOfferJsonLd, buildOfferSeoMetadata } from '../lib/offerSeo';
import { updatePageSeo } from '../lib/seo';
import { buildTelUrl, buildWhatsAppUrl, formatPkPhoneDisplay, isValidPkMobile, isValidPkPhone } from '../lib/phone';
import { isPlanFeatureEnabled } from '../lib/searchFilter';
import { getOfferDiscountLabel } from '../lib/offers';
import { formatDateShort } from '../lib/format';

export function OfferDetailPage() {
 const {slug=''}=useParams<{slug:string}>(); const {lang}=useI18n(); const {showToast}=useToast();
 const [detail,setDetail]=useState<PublicOfferDetail|null>(null); const [loading,setLoading]=useState(true); const [loadError,setLoadError]=useState(false);
 const refreshKey=useRealtimeRefreshKey(['offers','offer_products','businesses','business_products','plans']);
 const loadOffer=useCallback(async()=>{
  if(!slug){setDetail(null);setLoading(false);return;} setLoading(true);setLoadError(false);
  try{setDetail(await fetchPublicOfferBySlug(slug));}catch{setDetail(null);setLoadError(true);}finally{setLoading(false);}
 },[slug]);
 useEffect(()=>{void loadOffer();},[loadOffer,refreshKey]);
 const offer=detail?.offer??null; const business=detail?.business??null; const products=(detail?.products??[]).filter((product): product is ProductRow & { slug: string } => typeof product.slug === 'string' && product.slug.length > 0);
 const seoRecord=useMemo(()=>offer&&business?({...offer,slug:offer.slug||slug,business,products:products.map(p=>({name_en:p.name_en,name_ur:p.name_ur,slug:p.slug}))}):null,[offer,business,products,slug]);
 const metadata=useMemo(()=>seoRecord?buildOfferSeoMetadata(seoRecord):null,[seoRecord]);
 useEffect(()=>{
  if(!metadata||!seoRecord){updatePageSeo({title:'Offer not found',description:'This offer is not currently available on Hello Sadiqabad.',path:slug?`/offer/${slug}`:'/offer',robots:'noindex,follow'});return;}
  updatePageSeo({title:metadata.title,description:metadata.description,path:`/offer/${seoRecord.slug}`,image:metadata.image,jsonLd:buildOfferJsonLd(seoRecord,metadata)});
 },[metadata,seoRecord,slug]);
 const whatsappUrl=business&&offer&&metadata&&business.whatsapp_enabled!==false&&isValidPkMobile(business.whatsapp)&&isPlanFeatureEnabled(business.effective_features,'whatsapp')
  ?buildWhatsAppUrl(business.whatsapp,`Assalam-o-Alaikum, I am interested in your offer: ${offer.title}. Offer details: ${metadata.canonicalUrl}`):null;
 const share=async()=>{
  if(!metadata||!offer)return;const data={title:metadata.title,text:metadata.description,url:metadata.canonicalUrl};
  try{if(typeof navigator!=='undefined'&&navigator.share){await navigator.share(data);return;}
   if(typeof navigator!=='undefined'&&navigator.clipboard?.writeText){await navigator.clipboard.writeText(metadata.canonicalUrl);showToast(lang==='ur'?'Offer link copy ho gaya.':'Offer link copied.','success');return;}
   if(typeof window!=='undefined')window.prompt('Copy offer link',metadata.canonicalUrl);
  }catch(error){if(error instanceof Error&&error.name!=='AbortError')showToast(lang==='ur'?'Share nahi ho saka.':'Sharing is unavailable right now.','error');}
 };
 const discount=offer?getOfferDiscountLabel(offer,lang):null;
 return <AppShell><div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-5">
  <Link to="/offers" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"><ArrowLeft className="w-4 h-4"/>{lang==='ur'?'تمام آفرز پر واپس جائیں':'Back to offers'}</Link>
  {loading?<div className="grid gap-6 md:grid-cols-2 animate-pulse"><div className="aspect-[4/3] rounded-2xl bg-surface-container-high"/><div className="space-y-4"><div className="h-8 rounded bg-surface-container-high w-3/4"/><div className="h-24 rounded bg-surface-container-high"/></div></div>
  :!offer||!business||!metadata?<div className="max-w-xl mx-auto py-10 space-y-4"><ErrorState
   title={loadError?(lang==='ur'?'آفر لوڈ نہیں ہو سکی':'Offer could not be loaded'):(lang==='ur'?'آفر دستیاب نہیں':'Offer not found')}
   description={loadError?(lang==='ur'?'Internet check karein aur dobara koshish karein.':'Check your connection and try again.'):(lang==='ur'?'یہ آفر اب شائع شدہ نہیں یا اس کی مدت ختم ہو چکی ہے۔':'This offer is unpublished or is no longer valid.')}
   onRetry={()=>void loadOffer()}/></div>
  :<div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
   <section><ImageWithFallback src={offer.image_url||business.cover_url||business.logo_url} alt={offer.title} className="w-full aspect-[4/3] rounded-2xl object-cover bg-surface-container-low"/></section>
   <section className="space-y-4">
    <div className="flex flex-wrap items-center gap-2"><Badge variant="gold"><Tag className="w-3 h-3"/>{lang==='ur'?'فعال آفر':'Active offer'}</Badge>{discount&&<Badge variant="success">{discount}</Badge>}</div>
    <h1 className={lang==='ur'?'font-urdu text-3xl font-bold text-on-surface leading-relaxed':'text-3xl font-bold text-on-surface'}>{offer.title}</h1>
    {offer.description&&<p className={lang==='ur'?'font-urdu text-base text-on-surface-variant leading-8':'text-base text-on-surface-variant leading-7'}>{offer.description}</p>}
    <div className="flex flex-wrap gap-3 text-sm text-on-surface-variant"><span className="inline-flex items-center gap-1"><Calendar className="w-4 h-4"/>{lang==='ur'?'آغاز':'From'} {formatDateShort(offer.valid_from)}</span><span className="inline-flex items-center gap-1"><Calendar className="w-4 h-4"/>{lang==='ur'?'آخری تاریخ':'Until'} {formatDateShort(offer.valid_to)}</span></div>
    {offer.terms_and_conditions&&<Card className="p-4 space-y-2"><h2 className="font-bold text-on-surface">{lang==='ur'?'شرائط و ضوابط':'Terms & conditions'}</h2><p className="text-sm text-on-surface-variant whitespace-pre-line">{offer.terms_and_conditions}</p></Card>}
    <div className="flex flex-wrap gap-2">
     {whatsappUrl&&<a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#128C7E] px-4 py-2 text-sm font-bold text-white hover:opacity-90"><MessageCircle className="w-4 h-4"/>{lang==='ur'?'WhatsApp پر پوچھیں':'Ask on WhatsApp'}</a>}
     {business.phone_primary&&isValidPkPhone(business.phone_primary)&&<a href={buildTelUrl(business.phone_primary)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-outline-variant px-4 py-2 text-sm font-bold text-on-surface hover:bg-surface-container-low"><Phone className="w-4 h-4"/>{lang==='ur'?'کال کریں':'Call business'}</a>}
     <Button variant="outline" onClick={()=>void share()} leftIcon={<Share2 className="w-4 h-4"/>}>{lang==='ur'?'شیئر کریں':'Share'}</Button>
    </div>
    <Card className="p-4 space-y-2"><div className="flex items-center gap-3"><Store className="w-5 h-5 text-primary"/><div><p className="text-xs text-on-surface-variant">{lang==='ur'?'کاروبار':'Business'}</p><Link to={`/business/${business.slug}`} className="font-bold text-on-surface hover:text-primary hover:underline">{lang==='ur'?business.name_ur||business.name_en:business.name_en}</Link></div></div>
     {business.address_en&&<p className="text-sm text-on-surface-variant">{business.address_en}</p>}{business.phone_primary&&<p className="text-sm text-on-surface-variant">{formatPkPhoneDisplay(business.phone_primary)}</p>}</Card>
   </section>
   {products.length>0&&<section className="lg:col-span-2 space-y-3"><h2 className="text-xl font-bold text-on-surface">{lang==='ur'?'اس آفر سے متعلق مصنوعات':'Products included in this offer'}</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {products.map(p=><Link key={p.id} to={`/product/${p.slug}`} className="rounded-2xl border border-outline-variant/50 p-3 flex gap-3 hover:bg-surface-container-low"><ImageWithFallback src={p.photo_urls?.[0]||p.image_url} alt={p.name_en} className="w-20 h-20 rounded-xl object-cover shrink-0"/><span><span className="block font-bold text-on-surface">{lang==='ur'?p.name_ur||p.name_en:p.name_en}</span><span className="block text-xs text-on-surface-variant mt-1">{lang==='ur'?'تفصیل دیکھیں':'View product details'}</span></span></Link>)}
   </div></section>}
  </div>}
 </div></AppShell>;
}
