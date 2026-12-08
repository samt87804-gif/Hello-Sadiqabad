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
 assert.match(profile,/At a glance/);
 assert.match(profile,/Business quick facts/);
 assert.match(profile,/<OpenNowBadge[\\s\\S]*?openingHours=\\{business\\.opening_hours\\}[\\s\\S]*?isOpen24h=\\{business\\.is_open_24h\\}/);
 assert.match(profile,/business\\.category && \\(\\s*<div[\\s\\S]*?Category/);
 assert.match(profile,/business\\.area && \\(\\s*<div[\\s\\S]*?Area/);
 assert.match(profile,/isValidPkPhone\\(business\\.phone_primary\\) && \\(\\s*<div[\\s\\S]*?formatPkPhoneDisplay\\(business\\.phone_primary\\)/);
 assert.match(profile,/business\\.address_en \\|\\| business\\.address_ur/);
 assert.match(profile,/href=\\{directionsUrl\\}[\\s\\S]*?trackBusinessEvent\\(business\\.id, 'directions'\\)/);
 assert.equal((profile.match(/Get Directions/g) || []).length, 1);
 assert.match(profile,/canWhatsApp && \\(/);
 assert.match(profile,/isValidPkPhone\\(business\\.phone_primary\\) && \\(/);
});
