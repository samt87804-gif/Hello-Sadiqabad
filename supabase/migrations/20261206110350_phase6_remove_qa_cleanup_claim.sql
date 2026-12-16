-- Remove the temporary Phase 6 QA-only cleanup claim RPC after the controlled test.
begin;
drop function if exists public.claim_qa_store_payment_evidence_for_cleanup(uuid);
drop function if exists private.claim_qa_store_payment_evidence_for_cleanup(uuid);
commit;
