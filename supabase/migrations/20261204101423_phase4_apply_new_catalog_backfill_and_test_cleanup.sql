begin;

-- Backfill published businesses with missing publication timestamps to 4 Dec 2026, 00:00 PKT.
alter table public.businesses disable trigger trg_enforce_business_plan_limits;
update public.businesses
set published_at = timestamptz '2026-12-03 19:00:00+00', updated_at = now()
where status = 'published' and published_at is null;

-- Archive, do not delete, the five Owner-confirmed test paid-plan businesses.
update public.businesses set status = 'archived', updated_at = now()
where id in (
 '0154920b-024f-42ce-90ed-bdd76b4a8c9a',
 'a483c7b6-0eae-4172-b724-56279216da51',
 'b0411a89-040f-4838-8e26-87d911622d6c',
 'a8ebe5d2-841b-4f7d-9ec7-67bf5a40ddd2',
 '0d14d4af-6434-4b3c-aec3-3de0bb669a51'
)
and status = 'published' and plan_code in ('basic','premium');
alter table public.businesses enable trigger trg_enforce_business_plan_limits;

-- Remove only the Finance test ledger rows explicitly identified by the Owner.
alter table private.plan_receipt_adjustments disable trigger plan_receipt_adjustments_immutable;
alter table private.plan_receipts disable trigger plan_receipts_immutable;
delete from private.plan_receipt_adjustments where id in (
 'b7f4f8ed-753c-49e9-9798-354a9046defe',
 '9d263a9d-2d53-4e9c-91c2-0ac6fd838a3a'
);
delete from private.plan_receipts where id in (
 'a0392230-d4e6-4d58-9766-cef4aea8229b',
 '4be147a9-91d8-4f29-8e96-34d6f8f570e1',
 'a4eb75d1-f168-4e30-ba04-c5bf0dafcf4e',
 '94b633de-809e-4f2c-bba2-42bb7f83a4e0',
 '74b2bc7a-9fd0-4008-854e-0da04074c536',
 '64ca1cc8-e65b-4809-8020-dcc6d597a1b8'
);
alter table private.plan_receipt_adjustments enable trigger plan_receipt_adjustments_immutable;
alter table private.plan_receipts enable trigger plan_receipts_immutable;
delete from private.plan_assignments where id in (
 '209f8ca7-1aea-4746-81b2-408a5c1c0266',
 '59bf3bd9-11ca-4421-b28d-311954490397',
 'f5ae07f7-ea63-4a4a-a51e-11a0e4905ec3',
 '5c7764b9-bb7c-43a5-bb3c-a680dbb127d9',
 'fd6c6672-ba4b-4a14-8b57-2b125be21308'
);

update public.plans set price_note = 'Free for 6 months from publication', updated_at = now() where code = 'free';
update public.plans set price_note = 'Rs. 500 / month · Rs. 4,500 / year', updated_at = now() where code = 'basic';
update public.plans set price_note = 'Rs. 1,200 / month · Rs. 9,999 / year', updated_at = now() where code = 'premium';
commit;
