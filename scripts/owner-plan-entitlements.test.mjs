import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const legacyStoreMigration = read('../supabase/migrations/20261206202248_owner_store_plan_entitlements_and_basic_manual_orders.sql');
const invokerMigration = read('../supabase/migrations/20261206202342_owner_entitlement_invoker_wrappers.sql');
const orderPlanMigration = read('../supabase/migrations/20261206202428_owner_order_plan_helper_business_scope.sql');
const savedIdentityMigration = read('../supabase/migrations/20261206202713_owner_manual_order_saved_customer_identity_edit.sql');
const pricingMigration = read('../supabase/migrations/20261207173412_free_premium_effective_dated_pricing.sql');
const entitlementMigration = read('../supabase/migrations/20261207174444_free_premium_entitlement_consolidation.sql');
const pricingWrappersMigration = read('../supabase/migrations/20261207175748_admin_pricing_rpc_invoker_wrappers.sql');
const duplicateOrderMigration = read('../supabase/migrations/20261207184002_owner_store_order_duplicate.sql');
const customerBookMigration = read('../supabase/migrations/20261205215929_owner_business_management_center.sql');
const manualDialog = read('../src/components/owner/OwnerManualOrderDialog.tsx');
const ownerOrders = read('../src/pages/owner/OwnerOrders.tsx');
const ownerPages = read('../src/pages/owner/OwnerPortalPages.tsx');
const dashboard = read('../src/components/owner/OwnerDashboardWorkspace.tsx');
const ownerApi = read('../src/lib/ownerBusinessManagement.ts');
const customerHistory = read('../src/lib/customerOrderHistory.ts');
const seedData = read('../src/lib/seedData.ts');
const productEntitlements = read('../src/lib/productEntitlements.ts');
const offers = read('../src/lib/offers.ts');
const searchFilter = read('../src/lib/searchFilter.ts');
const businessProfile = read('../src/pages/BusinessProfile.tsx');
const chatKnowledge = read('../functions/_shared/chatKnowledge.js');

test('Manual orders and Store Orders are Premium-only in UI and server entitlement helpers', () => {
  assert.match(manualDialog, /isPremium \? fetchOwnerBusinessCustomers/);
  assert.match(manualDialog, /Manual orders and the Customer Book are Premium features/);
  assert.match(ownerOrders, /effectivePlanCode\(selectedBusiness\.plan_code, selectedBusiness\.plan_expires_at\) === 'premium'/);
  assert.match(ownerOrders, /if \(!businessId \|\| !isPremium\)/);
  assert.match(ownerOrders, /Store Orders are a Premium feature/);
  assert.match(ownerApi, /owner_create_manual_store_order/);
  assert.match(legacyStoreMigration, /create or replace function private\.owner_create_manual_store_order/);
  assert.match(legacyStoreMigration, /owner_create_store_order\(p_business_id,v_customer_id/);
  assert.match(savedIdentityMigration, /phone_e164=p_phone_e164/);
  assert.match(entitlementMigration, /owner_require_business_plan/);
  assert.match(entitlementMigration, /owner_require_order_plan/);
});

test('All former Basic business/order gates now require Premium; Basic falls back to Free', () => {
  assert.match(entitlementMigration, /p_minimum_plan is distinct from ''premium''/);
  assert.match(entitlementMigration, /case when b\.plan_code=''basic''.*?then ''free''/s);
  assert.match(entitlementMigration, /owner_require_business_plan\|owner_require_order_plan/);
  assert.match(entitlementMigration, /owner_global_search/);
  assert.match(entitlementMigration, /request_business_image_change/);
  assert.match(entitlementMigration, /request_business_offer_poster/);
  assert.match(entitlementMigration, /enforce_business_plan_limits/);
  assert.match(entitlementMigration, /search_businesses/);
  assert.match(entitlementMigration, /payment-verification review workflow/);
  assert.doesNotMatch(searchFilter, /basic:\s*2/);
  assert.match(searchFilter, /if \(planCode !== 'premium'\) return 'free'/);
});

test('Customer Book and Expenses remain Premium-only in UI and server RPCs', () => {
  for (const name of ['owner_list_business_customers', 'owner_upsert_business_customer', 'owner_archive_business_customer',
    'owner_list_business_expenses', 'owner_upsert_business_expense', 'owner_archive_business_expense']) {
    assert.match(legacyStoreMigration, /owner_require_business_plan\(p_business_id,'premium'\)/);
    assert.ok(legacyStoreMigration.includes('public.' + name));
  }
  assert.match(ownerPages, /Customer Book — Premium/);
  assert.match(ownerPages, /Business Expenses — Premium/);
  assert.match(ownerPages, /effectivePlanCode\(business\.plan_code, business\.plan_expires_at\) !== 'premium'/);
});

test('Free keeps WhatsApp and cover while Premium owns paid catalogue, offers and profile extras', () => {
  const freePlan = seedData.match(/id: 'plan-free',[\s\S]*?id: 'plan-premium'/)?.[0] ?? '';
  assert.match(freePlan, /whatsapp: true/);
  assert.match(freePlan, /cover: true/);
  assert.doesNotMatch(seedData, /id: 'plan-basic'/);
  assert.match(productEntitlements, /plan\?\.code !== 'premium'/);
  assert.doesNotMatch(offers, /code === 'basic'/);
  assert.match(businessProfile, /const canGallery = effPlan === 'premium'/);
  assert.match(chatKnowledge, /hasPaidFeatures = effectivePlan === 'premium'/);
});

test('Premium dashboard data is not fetched or displayed for Free businesses', () => {
  assert.match(ownerPages, /effCode === 'premium' \? biz\?\.id \?\? null : null/);
  assert.match(dashboard, /Business finances are part of Premium/);
  assert.doesNotMatch(dashboard, /recentOrders|Store activity|Payment snapshot|Customer insights/);
  assert.match(dashboard, /isPremium \|\| \['Edit Listing', 'Analytics', 'Reviews', 'Plan & Benefits'\]/);
});

test('Plan pricing is effective-dated and Basic cannot be assigned or requested', () => {
  assert.match(pricingMigration, /premium_plan_price_history/);
  assert.match(pricingMigration, /price_version_id/);
  assert.match(pricingMigration, /p_plan_code not in \(''free'',''premium''\)/);
  assert.match(pricingMigration, /p_requested_plan is distinct from ''premium''/);
  assert.match(pricingMigration, /v_target_plan is distinct from ''premium''/);
  assert.match(pricingMigration, /round\(v_total\*0\.40,2\)/);
});

test('Entitlement wrappers remain SECURITY INVOKER and the business guard remains private', () => {
  assert.match(invokerMigration, /security invoker/);
  assert.match(invokerMigration, /grant execute on function private\.owner_require_business_plan\(uuid,text\) to authenticated/);
  assert.match(legacyStoreMigration, /revoke all on function public\.owner_list_business_customers/);
});

test('Duplicate order is Premium-only, Owner-scoped, and never inherits payment or operational history', () => {
  assert.match(duplicateOrderMigration, /create or replace function private\.owner_duplicate_store_order/);
  assert.match(duplicateOrderMigration, /owner_require_business_plan\(v_source\.business_id,'premium'\)/);
  assert.match(duplicateOrderMigration, /join public\.businesses b on b\.id=o\.business_id and b\.owner_id=v_owner_id/);
  assert.match(duplicateOrderMigration, /'cash','cash_due','pending','owner_manual'/);
  assert.match(duplicateOrderMigration, /source_order_number/);
  assert.match(duplicateOrderMigration, /public\.owner_duplicate_store_order[\s\S]*?security invoker/);
  assert.match(duplicateOrderMigration, /revoke all on function public\.owner_duplicate_store_order\(uuid\) from public,anon,authenticated,service_role/);
  assert.match(ownerOrders, /Duplicate Order/);
  assert.match(ownerOrders, /Previous payment proof, dispatches, notes and decisions will not be copied/);
});

test('Customer Book shows factual first-recorded and repeat indicators from business-scoped linked order counts', () => {
  assert.match(ownerPages, /getCustomerOrderHistoryIndicator\(customer\.order_count\)/);
  assert.match(customerHistory, /First recorded order/);
  assert.match(customerHistory, /Repeat customer/);
  assert.match(ownerPages, /history\.kind === 'repeat'/);
  assert.match(ownerPages, /including unpaid or cancelled orders/);
  assert.match(ownerApi, /owner_list_business_customers/);
  assert.match(customerBookMigration, /b\.id=p_business_id and b\.owner_id=auth\.uid\(\)/);
  assert.match(customerBookMigration, /c\.business_id=p_business_id and c\.archived_at is null/);
  assert.match(customerBookMigration, /where o\.customer_id=c\.id and o\.deleted_at is null/);
});
