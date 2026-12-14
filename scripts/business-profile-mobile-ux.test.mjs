import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
test('public business WhatsApp visibility uses the effective database plan feature', () => {
 const profile=read('../src/pages/BusinessProfile.tsx'); const editor=read('../src/components/owner/ListingEditor.tsx');
 assert.match(profile,/isPlanFeatureEnabled\(\s*business\.effective_features\s*\?\?\s*business\.plan\?\.features,\s*'whatsapp'\s*\)/);
 assert.match(editor,/const canWhatsApp = activePlan\?\.features\.whatsapp \?\? false;/);
 assert.match(editor,/whatsapp: canWhatsApp \? form\.whatsapp\?\.trim\(\) \|\| null : null/);
});
test('gallery viewer is mobile-safe and supports touch navigation', () => {
 const v=read('../src/components/ui/DataDisplay.tsx');
 assert.match(v,/h-\[100dvh\]/); assert.match(v,/env\(safe-area-inset-top\)/); assert.match(v,/env\(safe-area-inset-bottom\)/);
 assert.match(v,/onTouchStart=\{handleTouchStart\}/); assert.match(v,/onTouchEnd=\{handleTouchEnd\}/);
 assert.doesNotMatch(v,/Business contact/); assert.match(v,/document\.body\.style\.overflow = 'hidden'/); assert.match(v,/Close \/ بند کریں/);
});
test('business sharing opens an adaptive mobile sheet and closes the viewer first', () => {
 const m=read('../src/components/ui/Modal.tsx'); const a=read('../src/components/directory/ActionModals.tsx'); const p=read('../src/pages/BusinessProfile.tsx');
 assert.match(m,/flex justify-center/); assert.match(m,/mobileSheet\?: boolean/); assert.match(m,/items-end sm:items-center/); assert.match(a,/mobileSheet/);
 assert.match(a,/wa\.me/); assert.match(a,/facebook\.com\/sharer/); assert.match(a,/navigator\.share/);
 assert.match(p,/onShare=\{\(\) => \{ setLightboxIdx\(null\); setShareOpen\(true\); \}\}/);
});

test('public business profile has section navigation and safe contact actions', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.match(profile,/aria-label=\{lang === 'ur' \? 'کاروباری پروفائل کے حصے' : 'Business profile sections'\}/);
 for (const id of ['profile-about','profile-offers','profile-services','profile-products','profile-gallery','profile-videos','profile-hours','profile-reviews','profile-contact']) {
  assert.match(profile,new RegExp('id="' + id + '"'));
  assert.match(profile,new RegExp("id: '" + id + "'"));
 }
 assert.match(profile,/\{isValidPkPhone\(business\.phone_primary\) && \(\s*<a\s+href=\{buildTelUrl\(business\.phone_primary\)\}/);
});

test('public business profile section navigation has touch-friendly mobile chips', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.match(profile,/Explore this business/);
 assert.match(profile,/Swipe to explore/);
 assert.match(profile,/snap-x snap-mandatory/);
 assert.match(profile,/overflow-x-auto pb-1 \[scrollbar-width:none\]/);
 assert.match(profile,/min-h-14 shrink-0 snap-start/);
 assert.match(profile,/bg-gradient-to-r from-primary\/5/);
 assert.match(profile,/group-hover:bg-primary group-hover:text-on-primary/);
 assert.match(profile,/dir=\{lang === 'ur' \? 'rtl' : 'ltr'\}/);
 for (const icon of ['Info','Tag','Wrench','Package','Camera','Smartphone','Clock3','Star','MapPin']) {
  assert.match(profile,new RegExp('icon: <' + icon + ' aria-hidden="true"'));
 }
});

test('public business profile presents verified quick facts once and keeps actions conditional', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.ok(profile.includes('At a glance'));
 assert.ok(profile.includes('Business quick facts'));
 assert.ok(profile.includes('<OpenNowBadge'));
 assert.ok(profile.includes('openingHours={business.opening_hours}'));
 assert.equal(profile.split('<OpenNowBadge').length - 1, 1);
 const breadcrumb=profile.slice(profile.indexOf('<nav aria-label="Breadcrumb"'),profile.indexOf('/* Identity Header Row */'));
 assert.ok(breadcrumb.includes('<OpenNowBadge'));
 assert.ok(profile.includes('business.category?.slug'));
 assert.doesNotMatch(profile,/lang === 'ur' \? 'شعبہ' : 'Category'/);
 assert.ok(profile.includes('business.area && ('));
 assert.ok(profile.includes('Area'));
 assert.ok(profile.includes('isValidPkPhone(business.phone_primary) && ('));
 assert.ok(profile.includes('formatPkPhoneDisplay(business.phone_primary)'));
 assert.equal(profile.split('formatPkPhoneDisplay(business.phone_primary)').length - 1, 1);
 assert.doesNotMatch(profile,/action\.callNow/);
 assert.ok(profile.includes('business.address_en || business.address_ur'));
 assert.equal(profile.split('business.address_en &&').length - 1, 1);
 assert.ok(profile.includes('business.address_en || business.address_ur || business.landmark_en || business.landmark_ur'));
 assert.ok(profile.includes('href={directionsUrl}'));
 assert.ok(profile.includes("trackBusinessEvent(business.id, 'directions')"));
 assert.equal(profile.split('Get Directions').length - 1, 1);
 assert.ok(profile.includes('canWhatsApp && ('));
});

test('At a glance contains validated business phone and Call/WhatsApp actions', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 const glanceStart=profile.indexOf('id="profile-contact"');
 const ownerCardStart=profile.indexOf('/* Owner profile, map and claim card */');
 assert.ok(glanceStart >= 0 && ownerCardStart > glanceStart);
 const glance=profile.slice(glanceStart,ownerCardStart);
 assert.match(glance,/Phone Number/);
 assert.match(glance,/formatPkPhoneDisplay\(business\.phone_primary\)/);
 assert.match(glance,/buildTelUrl\(callPhone\)/);
 assert.match(glance,/Call Now/);
 assert.match(glance,/canWhatsApp && \(/);
 assert.match(glance,/buildWhatsAppUrl\(business\.whatsapp/);
 assert.match(glance,/WhatsApp/);
 assert.match(glance,/canInquiry && \(/);
});

test('side card presents only public Owner profile fields, then map and conditional Claim Business', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 const ownerCardStart=profile.indexOf('/* Owner profile, map and claim card */');
 const relatedStart=profile.indexOf('/* Related Businesses */',ownerCardStart);
 const card=profile.slice(ownerCardStart,relatedStart);
 const owner=card.indexOf('Owner Profile');
 const map=card.indexOf('Map location');
 const claim=card.indexOf('Claim Business');
 assert.ok(owner >= 0 && map > owner && claim > map);
 assert.match(card,/ownerProfile\.photo_url/);
 assert.match(card,/ownerProfile\.display_name/);
 assert.match(card,/ownerProfile\.phone/);
 assert.match(card,/ownerProfile\.email/);
 assert.match(card,/\{!business\.owner_id && \(/);
 const api=read('../src/lib/api.ts');
 assert.match(api,/from\('owner_public_profile_directory'\)/);
 assert.doesNotMatch(card,/profiles\.avatar_url|auth\.users/);
});

test('public business profile displays every active offer and preserves canonical offer links', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.ok(profile.includes('const activeOffers = business.active_offers ?? [];'));
 assert.ok(profile.includes('activeOffers.map((offer) => {'));
 assert.ok(profile.includes('to={`/offer/${offer.slug}`}'));
 assert.ok(profile.includes('formatOfferDiscountLabel(offer, lang)'));
 assert.ok(profile.includes('offer.valid_to'));
 assert.ok(profile.includes('offer.image_url'));
});

test('public product catalogue uses fallback photos, accurate variant prices and existing detail links', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.ok(profile.includes('product.image_url || product.photo_urls?.[0] || null'));
 assert.ok(profile.includes('formatBusinessProductPrice(product, lang)'));
 assert.ok(profile.includes('activeVariants.map((variant) => {'));
 assert.ok(profile.includes('extraPhotos.map((url, photoIndex) => ('));
 assert.ok(profile.includes('to={`/product/${product.slug}`}'));
});


test('business profile defers offscreen media work without changing the gallery viewer', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 const image=read('../src/components/ui/ImageWithFallback.tsx');
 assert.match(profile,/<DeferredBusinessMap lat=\{business\.lat\} lng=\{business\.lng\} name=\{business\.name_en\} lang=\{lang\} \/>/);
 assert.match(profile,/new IntersectionObserver\([\s\S]*rootMargin: '240px 0px'/);
 assert.match(profile,/observer\.disconnect\(\)/);
 assert.match(profile,/loading="lazy"\s+referrerPolicy="strict-origin-when-cross-origin"/);
 assert.match(image,/loading = 'lazy'/);
 assert.match(image,/loading=\{loading\}/);
 assert.match(image,/decoding="async"/);
});


test('gallery Lightbox escapes transformed page stacking contexts and eagerly loads its active photo', () => {
 const display=read('../src/components/ui/DataDisplay.tsx');
 const image=read('../src/components/ui/ImageWithFallback.tsx');
 assert.match(display,/return createPortal\([\s\S]*document\.body/);
 assert.match(display,/fit="contain" loading="eager"/);
 assert.match(image,/loading\?: 'eager' \| 'lazy'/);
 assert.match(image,/loading = 'lazy'/);
 assert.match(image,/loading=\{loading\}/);
});

test('business cover image uses 16:9 on mobile and 16:4 on desktop, with facts below the cover and no duplicate sticky actions', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.ok(profile.includes('className="relative w-full aspect-video md:aspect-[16/4] bg-surface-container-high overflow-hidden"'));
 assert.ok(profile.includes('<Container className="relative space-y-6">'));
 const breadcrumb=profile.slice(profile.indexOf('<nav aria-label="Breadcrumb"'),profile.indexOf('/* Identity Header Row */'));
 assert.ok(breadcrumb.includes('<OpenNowBadge'));
 assert.doesNotMatch(profile,/relative -mt-10 space-y-6/);
 assert.doesNotMatch(profile,/Stitch 06 Sticky Mobile Action Bar/);
 assert.doesNotMatch(profile,/fixed bottom-9 inset-x-0 z-30 md:hidden/);
});

test('public product catalogue initially shows four products and expands with View All', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.ok(profile.includes('const visibleProducts = showAllProducts ? products : products.slice(0, 4);'));
 assert.ok(profile.includes('visibleProducts.map((product) => {'));
 assert.ok(profile.includes('products.length > 4'));
 assert.ok(profile.includes('View All ('));
 assert.ok(profile.includes('aria-expanded={showAllProducts}'));
 assert.ok(profile.includes('setShowAllProducts((current) => !current)'));
});

test('reviews display honest aggregate ratings and readable dated owner responses', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.match(profile,/business\.rating_avg === 'number'[\s\S]*business\.rating_count > 0/);
 assert.doesNotMatch(profile,/business\.rating_avg \?\? 5/);
 assert.match(profile,/<time dateTime=\{rev\.created_at\}/);
 assert.match(profile,/<time dateTime=\{rev\.owner_reply_at\}/);
 assert.match(profile,/Owner response/);
});

test('business location and opening hours are easier to read in English and Urdu', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 const hours=read('../src/components/directory/OpenNowBadge.tsx');
 assert.match(profile,/Business address and landmark/);
 assert.match(profile,/Map location/);
 assert.match(profile,/<DeferredBusinessMap lat=\{business\.lat\} lng=\{business\.lng\} name=\{business\.name_en\} lang=\{lang\} \/>/);
 assert.match(hours,/lang === 'ur' \? 'آج' : 'Today'/);
 assert.match(hours,/lang === 'ur' \? 'بند' : 'Closed'/);
});


test('public business profile map has an accessible description and direct directions link', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.match(profile,/role="img"[\s\S]*aria-label=\{loadError[\s\S]*Map showing \$\{name\}[\s\S]*کا نقشہ/);
 assert.match(profile,/role="region"[\s\S]*aria-busy=\{!isVisible\}[\s\S]*aria-label=\{lang === 'ur'/);
 assert.match(profile,/dir="ltr"/);
 assert.match(profile,/<DeferredBusinessMap lat=\{business\.lat\} lng=\{business\.lng\} name=\{business\.name_en\} lang=\{lang\} \/>/);
 assert.match(profile,/href=\{directionsUrl\}[\s\S]*target="_blank"[\s\S]*rel="noopener noreferrer"[\s\S]*Open directions in Google Maps/);
 assert.match(profile,/نقشے میں راستہ کھولیں/);
});

test('public business profile exposes consistent keyboard focus and decorative verification icons', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.match(profile,/\[&_a:focus-visible\]:outline-2/);
 assert.match(profile,/\[&_button:focus-visible\]:outline-2/);
 assert.match(profile,/<BadgeCheck aria-hidden="true"/);
});


test('public profile keeps map code and styles off the initial route bundle', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 assert.doesNotMatch(profile,/^import L from 'leaflet'/m);
 assert.doesNotMatch(profile,/^import 'leaflet\/dist\/leaflet\.css'/m);
 assert.match(profile,/Promise\.all\(\[[\s\S]*import\('leaflet'\)[\s\S]*import\('leaflet\/dist\/leaflet\.css'\)/);
 assert.match(profile,/loading="eager"/);
 assert.match(profile,/Map preview unavailable/);
});

test('public profile accessibility preserves visible labels, contrast and touch targets', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 const language=read('../src/components/layout/LanguageMenu.tsx');
 const footer=read('../src/components/layout/AppFooter.tsx');
 assert.match(profile,/Open directions in Google Maps for \$\{business\.name_en\}/);
 assert.match(profile,/text-on-surface-variant/);
 assert.match(profile,/bg-whatsapp text-slate-950/);
 assert.doesNotMatch(language,/aria-label="Switch Language"/);
 assert.match(language,/<span className="font-urdu[^>]*>اردو<\/span>/);
 assert.match(footer,/min-h-7 items-center gap-1 px-2\.5 py-1/);
});

test('public business profile only hydrates approved reviews and keeps verified status sourced from the protected business field', () => {
 const profile=read('../src/pages/BusinessProfile.tsx');
 const api=read('../src/lib/api.ts');
 assert.match(api,/\.from\('reviews'\)\.select\('\*'\)[\s\S]*?\.eq\('status', 'approved'\)/);
 assert.match(profile,/const reviews = business\.approved_reviews \?\? \[\]/);
 assert.match(profile,/business\.is_verified && \(/);
 assert.doesNotMatch(profile,/business\.rating_avg \?\? 5/);
});
