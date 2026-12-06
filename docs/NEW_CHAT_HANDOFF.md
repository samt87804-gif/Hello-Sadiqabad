# Latest checkpoint — Owner Dashboard Business Management Center increment 2 — 6 December 2026

## User authorization and requested scope
- Owner directly authorized a more useful responsive Owner Dashboard with Today, 7D, 30D and 90D KPI cards; sales, orders, expenses, profile views, calls, WhatsApp, directions, shares and total interactions; quick actions; reports; and Owner CRUD for orders, customers and expenses.
- Owner also asked for a standing documentation rule so new chats can continue safely. Rule 13 was added to docs/PROJECT_WORKING_RULES.md.

## Current code implementation committed, CI-passed and deployed
- New src/lib/ownerBusinessManagement.ts: authenticated RPC helpers and types for business summary, Customer Book, Expenses and manual cash orders.
- New src/components/owner/OwnerFinancialChart.tsx: responsive daily collected-sales vs expenses SVG chart.
- New src/components/owner/OwnerManualOrderDialog.tsx: manual cash-order create/edit form with saved customer, active product/variant, delivery area and server-priced total preview.
- Updated src/components/owner/OwnerDashboardWorkspace.tsx: Today/7D/30D/90D selector; engagement KPI cards; Total Interactions excludes Profile Views; financial cards and chart; financial CSV; direct Add Order, Customers and Expenses actions.
- Updated src/pages/owner/OwnerPortalPages.tsx: selected-period financial summary and export; Owner Customers and Owner Expenses pages with create/search/edit/soft-archive.
- Updated src/pages/owner/OwnerOrders.tsx: Add Order, eligible manual order edit/archive and business-switch cleanup.
- Updated src/lib/storeOrders.ts: manual order/customer identity and editability fields in typed order results.
- Updated src/lib/ownerDashboardExport.ts and tests for financial CSV.
- Updated src/App.tsx and src/components/owner/OwnerNav.tsx with Customer/Expenses routes and links.
- Final source commit: 1b214573ef1cf22b3cbf5030c5c3924a05e123d5 (directly on main). The preceding implementation commit 6206ef9c897a506e905acbcc3bb1d2e5390a60a3 initially failed because the financial CSV export function was missing; the follow-up commit added it.
- Exact-commit GitHub CI run 47576794657 passed: TypeScript, automated tests, production build, Edge Function type checks and dependency advisory gate.
- Cloudflare Pages production deployment 5953a6c5-7a10-4294-8582-9f9ec585cd1e succeeded for exact commit 1b214573ef1cf22b3cbf5030c5c3924a05e123d5. Canonical alias https://hellosadiqabad.com is attached.
- Deployment is verified; authenticated Owner UI behavior is not browser-tested by the assistant. Owner manual acceptance remains pending.

## KPI/accounting definitions
- Collected Sales = only payment_status verified/cash_received with non-null paid_at, by Pakistan local calendar date. Pending/rejected proofs and Cash Due are excluded.
- Orders = non-archived orders by created_at in the selected PKT date window.
- Expenses = non-archived records by Owner-entered PKT expense_date.
- Total Interactions = Calls + WhatsApp + Directions + Shares; Profile Views are separate.
- Open Cash Due is shown separately; it is not collected sales.
- Financial CSV contains daily sales, order count, expenses, selected-period totals, Today values, open cash due and PKT generation time; it excludes customer phone/address.

## Owner CRUD and security rules
- Customer Book: private, business-scoped create/search/edit/archive; Pakistani phone normalized; archive preserves historical order links.
- Expenses: private, business-scoped create/search/edit/archive; date/category/description/amount/notes; archive excludes future totals but preserves audit history.
- Manual Orders: use saved customers and active catalog products/variants; server recalculates prices. New orders start cash_due; p_mark_paid=true is rejected. Cash receipt can only be recorded after fulfilment completion.
- Only order_source owner_manual orders may be edited/archived. Guest orders cannot be edited/archived. Any manual order with payment evidence, received payment or fulfilment progress is locked. Archive is soft only.
- Private Customer/Expense tables have RLS enabled and no direct authenticated table grants; Owner operations are guarded RPCs. Admin Store Orders remains read-only.
- Checkout launch flags, subscriptions, plans, payment gateways and inventory/stock were not changed.

## Live Supabase migration history
1. 20261205215929_owner_business_management_center
2. 20261205220018_owner_manual_order_identity_fix
3. 20261205220042_owner_order_edit_audit_snapshot
4. 20261205220659_owner_financial_series_order_count_fix
5. 20261205221646_owner_manual_order_cash_due_guard
6. 20261205222011_owner_manual_order_crud_source_guard
- Rollback-only authenticated Owner tests passed for Customer/Expense CRUD, manual Order create/edit/archive, server-priced items, fulfilment progression, cash receipt after completion, cash-at-creation denial, guest-order edit/archive denial, financial aggregation and cross-business denial.
- Post-test synthetic fixture counts are zero. Direct authenticated table reads of private customer records remain denied.
- Security Advisor has existing project-wide warnings and informational RLS-no-policy findings for private tables whose direct table grants are withheld; no new public SECURITY DEFINER warning was reported for these RPC wrappers.

## Documentation and continuity
- Active plan: docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md.
- Owner Portal audit, roadmap, Business Growth master plan and Phase 6 integration note updated.
- Rule 13 in docs/PROJECT_WORKING_RULES.md requires these documents to be updated after every meaningful Owner Dashboard/business-management change and requires a fresh source-of-truth review at the start of every new chat.

## Next verification gates
- [x] Commit source, six migration files and docs directly to main (final source commit 1b214573ef1cf22b3cbf5030c5c3924a05e123d5).
- [x] Exact-commit GitHub CI run 47576794657 passed all configured jobs.
- [x] Cloudflare Pages deployment 5953a6c5-7a10-4294-8582-9f9ec585cd1e succeeded and canonical alias is attached.
- [x] Owner confirmed all 12 manual tests passed on 6 December 2026: Today/7D/30D/90D KPIs, KPI arithmetic, financial chart/CSV, Customer CRUD, Expenses CRUD, manual Order creation/server pricing/Cash Due, edit/archive restrictions, cross-business isolation, desktop/tablet/mobile responsiveness, and Admin read-only Store Orders regression.
- [x] Owner manual acceptance for Dashboard increment 2 is complete and recorded in the active plan, Owner Portal audit plan and roadmap.

## Phase 6 / launch gates
- Previous Owner Orders UI and Admin read-only manual acceptance passed; exact synthetic fixtures were cleaned with zero leftovers.
- Dashboard increment 2 manual acceptance is now passed separately; it does not alter Phase 6 launch conditions.
- Actual deployed cleanup-worker R2 deletion-failure/retry integration and final Phase 6 acceptance review remain pending.
- Guest checkout remains locked; no Basic/Premium monthly/yearly subscriptions activated. Do not unlock checkout or activate plans without explicit launch approval.

## Next safe action
- Resume Phase 6 final verification by designing a production-safe synthetic failure-path test for the deployed cleanup worker. Do not disrupt the R2 binding, alter real evidence, change cron/Vault secrets, or unlock checkout. If the worker cannot be forced to fail safely through the existing production contract, add isolated automated fault-injection coverage and keep the deployed-worker failure gate explicitly pending.

