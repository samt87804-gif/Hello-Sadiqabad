-- Temporary, tightly scoped Phase 6 QA claim path. It cannot claim ordinary evidence.
begin;
create or replace function private.claim_qa_store_payment_evidence_for_cleanup(p_evidence_id uuid)
returns table(evidence_id uuid,order_id uuid,business_id uuid,object_key text)
language plpgsql security definer set search_path=''
as $function$
begin
  if p_evidence_id is null then raise exception 'A QA evidence identifier is required' using errcode='22023'; end if;
  return query
  update private.store_order_payment_evidence e
  set status='deleting',delete_attempts=e.delete_attempts+1,next_delete_at=null,updated_at=now()
  from private.store_orders o
  where e.id=p_evidence_id and o.id=e.order_id
    and o.order_number like 'QA-PH6-CLEANUP-%'
    and e.transaction_reference like 'QA-PH6-CLEANUP-%'
    and e.object_key='store-order-evidence/'||e.business_id::text||'/'||e.order_id::text||'/'||e.id::text||'.webp'
    and ((e.status in ('submitted','verified','rejected') and e.retention_delete_after is not null and e.retention_delete_after<=now())
      or (e.status='delete_retry' and e.next_delete_at is not null and e.next_delete_at<=now()))
  returning e.id,e.order_id,e.business_id,e.object_key;
end
$function$;
create or replace function public.claim_qa_store_payment_evidence_for_cleanup(p_evidence_id uuid)
returns table(evidence_id uuid,order_id uuid,business_id uuid,object_key text)
language sql security invoker set search_path=''
as $function$ select * from private.claim_qa_store_payment_evidence_for_cleanup(p_evidence_id); $function$;
revoke all on function private.claim_qa_store_payment_evidence_for_cleanup(uuid) from public,anon,authenticated;
grant execute on function private.claim_qa_store_payment_evidence_for_cleanup(uuid) to service_role;
revoke all on function public.claim_qa_store_payment_evidence_for_cleanup(uuid) from public,anon,authenticated;
grant execute on function public.claim_qa_store_payment_evidence_for_cleanup(uuid) to service_role;
commit;
