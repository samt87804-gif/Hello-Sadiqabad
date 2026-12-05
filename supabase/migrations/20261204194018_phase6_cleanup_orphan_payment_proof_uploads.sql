-- Also reclaim abandoned proof uploads and retry failed R2 deletions.
begin;
create index store_order_evidence_orphan_upload_idx
  on private.store_order_payment_evidence(created_at)
  where status in ('upload_pending','expired');
create index store_order_evidence_delete_retry_idx
  on private.store_order_payment_evidence(next_delete_at)
  where status='delete_retry';

create or replace function private.claim_expired_store_payment_evidence(p_limit integer default 25)
returns table(evidence_id uuid,order_id uuid,business_id uuid,object_key text)
language plpgsql security definer set search_path=''
as $function$
begin
  if p_limit is null or p_limit<1 or p_limit>100 then
    raise exception 'Invalid cleanup batch size' using errcode='22023';
  end if;
  update private.store_order_payment_evidence
  set status='delete_retry',next_delete_at=now(),updated_at=now()
  where status='deleting' and updated_at<=now()-interval '15 minutes';

  return query
  with candidates as (
    select e.id from private.store_order_payment_evidence e
    where (
      (e.status in ('submitted','verified','rejected') and e.retention_delete_after is not null and e.retention_delete_after<=now())
      or (e.status='delete_retry' and (e.next_delete_at is null or e.next_delete_at<=now()))
      or (e.status in ('upload_pending','expired') and e.created_at<=now()-interval '10 minutes')
    )
    order by coalesce(e.retention_delete_after,e.created_at),e.created_at
    for update skip locked limit p_limit
  )
  update private.store_order_payment_evidence e
  set status='deleting',delete_attempts=e.delete_attempts+1,next_delete_at=null,updated_at=now()
  from candidates c where e.id=c.id
  returning e.id,e.order_id,e.business_id,e.object_key;
end
$function$;

create or replace function private.finish_store_payment_evidence_cleanup(
  p_evidence_id uuid,p_success boolean,p_error text default null
) returns boolean
language plpgsql security definer set search_path=''
as $function$
declare
  v_evidence private.store_order_payment_evidence%rowtype;
  v_retry_hours integer;
  v_action text;
begin
  select e.* into v_evidence from private.store_order_payment_evidence e
  where e.id=p_evidence_id for update;
  if not found then return false; end if;
  if p_success then
    v_action:=case when v_evidence.retention_delete_after is null
      then 'system.store_payment_evidence_upload_expired'
      else 'system.store_payment_evidence_deleted' end;
    insert into public.audit_logs(actor_id,action,entity,entity_id,details)
    values(null,v_action,'store_order',v_evidence.order_id::text,
      jsonb_build_object('business_id',v_evidence.business_id,'evidence_id',v_evidence.id,
        'retention_days',case when v_evidence.retention_delete_after is null then null else 180 end));
    delete from private.store_order_payment_evidence where id=p_evidence_id;
    return true;
  end if;
  v_retry_hours:=least(24,greatest(1,power(2,least(v_evidence.delete_attempts,5))::integer));
  update private.store_order_payment_evidence
  set status='delete_retry',next_delete_at=now()+make_interval(hours=>v_retry_hours),updated_at=now()
  where id=p_evidence_id;
  return false;
end
$function$;
commit;
