import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const migration = read('../supabase/migrations/20261206202248_owner_store_plan_entitlements_and_basic_manual_orders.sql');
const invokerMigration = read('../supabase/migrations/20261206202342_owner_entitlement_invoker_wrappers.sql');
const orderPlanMigration = read('../supabase/migrations/20261206202428_owner_order_plan_helper_business_scope.sql');
const savedIdentityMigration = read('../supabase/migrations/20261206202713_owner_manual_order_saved_customer_identity_edit.sql');
const manualDialog = read('../src/components/owner/OwnerManualOrderDialog.tsx');
const ownerPages = read('../src/pages/owner/OwnerPortalPages.tsx');
const dashboard = read('../src/components/owner/OwnerDashboardWorkspace.tsx');
const ownerApi = read('../src/lib/ownerBusinessManagement.ts');

test('Basic manual order captures customer identity without Customer Book lookup', () => {
  assert.match(manualDialog, /isPremium \? fetchOwnerBusinessCustomers/);
  assert.match(manualDialog, /Basic plan: customer name aur mobile/);
  assert.match(ownerApi, /owner_create_manual_store_order/);
  assert.match(migration, /create or replace function private\.owner_create_manual_store_order/);
  assert.match(migration, /on conflict \(business_id,phone_e164\) where archived_at is null/);
  assert.match(migration, /owner_create_store_order\(p_business_id,v_customer_id/);
  assert.match(savedIdentityMigration, /phone_e164=p_phone_e164/);
});

test('Customer Book and Expenses are Premium-only in UI and server RPCs', () => {
  for (const name of ['owner_list_business_customers', 'owner_upsert_business_customer', 'owner_archive_business_customer',
    'owner_list_business_expenses', 'owner_upsert_business_expense', 'owner_archive_business_expense']) {
    assert.match(migration, /owner_require_business_plan\(p_business_id,'premium'\)/);
    assert.ok(migration.includes('public.' + name));
  }
  assert.match(ownerPages, /Customer Book — Premium/);
  assert.match(ownerPages, /Business Expenses — Premium/);
  assert.match(ownerPages, /effectivePlanCode\(business\.plan_code, business\.plan_expires_at\) !== 'premium'/);
});

test('Store Orders require Basic or Premium and reject expired/Free access server-side', () => {
  assert.match(migration, /p_minimum_plan not in \('basic','premium'\)/);
  assert.match(migration, /p_minimum_plan='basic' and v_plan not in \('basic','premium'\)/);
  assert.match(migration, /owner_require_business_plan\(p_business_id,'basic'\)/);
  assert.match(orderPlanMigration, /join public\.businesses b on b\.id=o\.business_id and b\.owner_id=v_owner_id/);
});

test('Basic dashboard exposes only simple sales and order totals', () => {
  assert.match(dashboard, /Basic plan includes a simple collected-sales and order-count summary/);
  assert.match(dashboard, /\{isPremium && <Button[\s\S]{0,300}Export financial report/);
  assert.match(dashboard, /\{isPremium && <Card[\s\S]{0,300}Total expenses/);
});

test('entitlement wrappers remain SECURITY INVOKER and helper stays private', () => {
  assert.match(invokerMigration, /security invoker/);
  assert.match(invokerMigration, /grant execute on function private\.owner_require_business_plan\(uuid,text\) to authenticated/);
  assert.match(migration, /revoke all on function public\.owner_list_business_customers/);
});
