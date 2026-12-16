begin;

alter table private.store_orders add column if not exists cancellation_reason text;

create or replace function private.require_store_order_cancellation_reason()
returns trigger language plpgsql set search_path=''
as $function$
begin
 if new.fulfillment_status='cancelled' and old.fulfillment_status is distinct from 'cancelled'
   and (new.cancellation_reason is null or char_length(btrim(new.cancellation_reason)) not between 3 and 500) then
  raise exception 'A cancellation reason of 3 to 500 characters is required' using errcode='22023';
 end if;
 return new;
end
$function$;
revoke all on function private.require_store_order_cancellation_reason() from public,anon,authenticated,service_role;
drop trigger if exists store_order_cancellation_reason_required on private.store_orders;
create trigger store_order_cancellation_reason_required before update of fulfillment_status on private.store_orders
for each row execute function private.require_store_order_cancellation_reason();

create or replace function private.owner_update_store_order_fulfillment(p_order_id uuid,p_next_status text,p_cancellation_reason text)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
 v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype; v_allowed boolean:=false;
 v_reason text:=nullif(btrim(coalesce(p_cancellation_reason,'')),'');
begin
 if v_owner_id is null or p_next_status not in ('accepted','processing','ready','out_for_delivery','completed','cancelled') then raise exception 'Invalid fulfilment request' using errcode='22023'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then raise exception 'Active Owner account required' using errcode='42501'; end if;
 if p_next_status='cancelled' and (v_reason is null or char_length(v_reason) not between 3 and 500) then raise exception 'A cancellation reason of 3 to 500 characters is required' using errcode='22023'; end if;
 if p_next_status<>'cancelled' and p_cancellation_reason is not null then raise exception 'Cancellation reason is only accepted when cancelling an order' using errcode='22023'; end if;
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id where o.id=p_order_id and o.deleted_at is null for update of o;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 v_allowed:=case v_order.fulfillment_status when 'pending' then p_next_status in ('accepted','cancelled') when 'accepted' then p_next_status in ('processing','cancelled') when 'processing' then p_next_status in ('ready','cancelled') when 'ready' then p_next_status in ('out_for_delivery','completed','cancelled') when 'out_for_delivery' then p_next_status in ('completed','cancelled') else false end;
 if not v_allowed then raise exception 'This fulfilment transition is not allowed' using errcode='22023'; end if;
 if p_next_status in ('processing','ready','out_for_delivery','completed') and v_order.payment_method not in ('cod','cash') and v_order.payment_status<>'verified' then raise exception 'Manual payment must be verified before fulfilment proceeds' using errcode='42501'; end if;
 if p_next_status='cancelled' and v_order.payment_status in ('pending_verification','verified','cash_received') then raise exception 'This order cannot be cancelled in its current payment state' using errcode='42501'; end if;
 update private.store_orders set fulfillment_status=p_next_status,
  cancellation_reason=case when p_next_status='cancelled' then v_reason else cancellation_reason end,
  completed_at=case when p_next_status='completed' then coalesce(completed_at,now()) else completed_at end,
  cancelled_at=case when p_next_status='cancelled' then coalesce(cancelled_at,now()) else cancelled_at end,updated_at=now()
 where id=p_order_id;
 if p_next_status in ('completed','cancelled') then
  update private.store_order_payment_evidence set retention_delete_after=coalesce(retention_delete_after,now()+interval '180 days'),updated_at=now()
  where order_id=p_order_id and status in ('submitted','verified','rejected');
 end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner_id,'owner.store_order_fulfillment_updated','store_order',p_order_id::text,
  jsonb_build_object('business_id',v_order.business_id,'from',v_order.fulfillment_status,'to',p_next_status,'payment_status',v_order.payment_status,'cancellation_reason',case when p_next_status='cancelled' then v_reason else null end));
 return jsonb_build_object('order_id',p_order_id,'fulfillment_status',p_next_status,'payment_status',v_order.payment_status,'cancellation_reason',case when p_next_status='cancelled' then v_reason else null end);
end
$function$;

create or replace function private.owner_update_store_order_fulfillment(p_order_id uuid,p_next_status text)
returns jsonb language sql security definer set search_path=''
as $function$ select private.owner_update_store_order_fulfillment(p_order_id,p_next_status,null::text) $function$;

create or replace function public.owner_update_store_order_fulfillment(p_order_id uuid,p_next_status text,p_cancellation_reason text)
returns jsonb language plpgsql security invoker set search_path=''
as $function$
begin perform private.owner_require_order_plan(p_order_id,'basic'); return private.owner_update_store_order_fulfillment(p_order_id,p_next_status,p_cancellation_reason); end
$function$;

revoke all on function private.owner_update_store_order_fulfillment(uuid,text,text) from public,anon;
grant execute on function private.owner_update_store_order_fulfillment(uuid,text,text) to authenticated;
revoke all on function private.owner_update_store_order_fulfillment(uuid,text) from public,anon;
grant execute on function private.owner_update_store_order_fulfillment(uuid,text) to authenticated,service_role;
revoke all on function public.owner_update_store_order_fulfillment(uuid,text,text) from public,anon;
grant execute on function public.owner_update_store_order_fulfillment(uuid,text,text) to authenticated;

create or replace function private.owner_record_store_delivery_attempt_failure(p_order_id uuid,p_outcome text,p_reason text)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
 v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype;
 v_outcome text:=btrim(coalesce(p_outcome,'')); v_reason text:=btrim(coalesce(p_reason,''));
 v_attempt integer; v_event_id bigint; v_created_at timestamptz;
begin
 if v_owner_id is null or not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then raise exception 'Active Owner account required' using errcode='42501'; end if;
 if p_order_id is null or v_outcome not in ('customer_unavailable','address_issue','customer_rescheduled','other') or char_length(v_reason) not between 3 and 500 then raise exception 'Select a valid failed-delivery outcome and enter a 3 to 500 character note' using errcode='22023'; end if;
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id where o.id=p_order_id and o.deleted_at is null for update of o;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 if v_order.fulfillment_status<>'out_for_delivery' then raise exception 'A failed delivery attempt can only be recorded while the order is out for delivery' using errcode='22023'; end if;
 if v_order.payment_method not in ('cod','cash') and v_order.payment_status<>'verified' then raise exception 'Manual payment must be verified before delivery attempts are recorded' using errcode='42501'; end if;
 select count(*)::integer+1 into v_attempt from public.audit_logs al where al.entity='store_order' and al.entity_id=p_order_id::text and al.details->>'business_id'=v_order.business_id::text and al.action='owner.store_order_delivery_attempt_failed';
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner_id,'owner.store_order_delivery_attempt_failed','store_order',p_order_id::text,jsonb_build_object('business_id',v_order.business_id,'attempt_number',v_attempt,'delivery_outcome',v_outcome,'delivery_reason',v_reason))
 returning id,created_at into v_event_id,v_created_at;
 return jsonb_build_object('event_id',v_event_id,'attempt_number',v_attempt,'delivery_outcome',v_outcome,'delivery_reason',v_reason,'created_at',v_created_at);
end
$function$;
revoke all on function private.owner_record_store_delivery_attempt_failure(uuid,text,text) from public,anon;
grant execute on function private.owner_record_store_delivery_attempt_failure(uuid,text,text) to authenticated;

create or replace function public.owner_record_store_delivery_attempt_failure(p_order_id uuid,p_outcome text,p_reason text)
returns jsonb language plpgsql security invoker set search_path=''
as $function$
begin perform private.owner_require_order_plan(p_order_id,'basic'); return private.owner_record_store_delivery_attempt_failure(p_order_id,p_outcome,p_reason); end
$function$;
revoke all on function public.owner_record_store_delivery_attempt_failure(uuid,text,text) from public,anon;
grant execute on function public.owner_record_store_delivery_attempt_failure(uuid,text,text) to authenticated;

do $migration$
declare v_definition text;
begin
 v_definition:=pg_get_functiondef('private.owner_get_store_order_detail(uuid)'::regprocedure);
 v_definition:=replace(v_definition,'''payment_status'',al.details->>''payment_status'',''rejection_reason'',coalesce(al.details->>''rejection_reason'',e.rejection_reason)',
  '''payment_status'',al.details->>''payment_status'',''rejection_reason'',coalesce(al.details->>''rejection_reason'',e.rejection_reason),''cancellation_reason'',al.details->>''cancellation_reason'',''delivery_outcome'',al.details->>''delivery_outcome'',''delivery_reason'',al.details->>''delivery_reason'',''attempt_number'',nullif(al.details->>''attempt_number'','''')::integer');
 v_definition:=replace(v_definition,'''owner.store_order_archived'');','''owner.store_order_archived'',''owner.store_order_delivery_attempt_failed'');');
 v_definition:=replace(v_definition,'''cancelled_at'',v_order.cancelled_at,','''cancelled_at'',v_order.cancelled_at,''cancellation_reason'',v_order.cancellation_reason,');
 if v_definition not like '%owner.store_order_delivery_attempt_failed%' then raise exception 'Could not safely extend the existing Owner order detail history query'; end if;
 execute v_definition;
end
$migration$;

commit;
