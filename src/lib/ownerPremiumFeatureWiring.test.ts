import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const pages=readFileSync(new URL('../pages/owner/OwnerPortalPages.tsx',import.meta.url),'utf8');
const modules=readFileSync(new URL('../components/owner/OwnerModules.tsx',import.meta.url),'utf8');
test('Owner Products loads the plan catalogue before evaluating Premium product allowance',()=>{
 assert.match(pages,/OWNER_PRODUCTS_DATA: OwnerPortalDataOptions = \{ plans: true, products: true, submissions: true \}/);
 assert.match(modules,/getActiveProductLimit\(plan\)/);
});
test('Premium Analytics renders complete sourced reporting only for effective Premium',()=>{
 assert.match(pages,/isFullAnalytics=\{effectivePlanCode\(biz\.plan_code, biz\.plan_expires_at\) === 'premium'\}/);
 assert.match(modules,/OwnerEngagementChart stats=\{stats\}/);assert.match(modules,/buildOwnerEngagementCsv\(stats, businessName, days\)/);
 assert.match(modules,/Top search terms finding your business/);assert.match(modules,/Daily activity breakdown/);
 assert.match(modules,/stats\.totals\.directions/);assert.match(modules,/stats\.totals\.shares/);
});
