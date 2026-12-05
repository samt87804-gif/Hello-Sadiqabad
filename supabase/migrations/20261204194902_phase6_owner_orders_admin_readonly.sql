-- Phase 6 Increment 4: Owner order operations and Super Admin read-only inspection.
begin;
create or replace function private.owner_list_store_orders(p_business_id uuid,p_payment_status text default null,p_fulfillment_status text default null,p_limit integer default 50,p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner_id uuid:=auth.uid(); v_result jsonb;
begin
 if v_owner_id is null or p_business_id is null or p_limit<1 or p_limit>100 or p_offset<0 or p_offset>10000 then raise exception 'Invalid order list request' using errcode='22023'; end if;
 if p_payment_status is not null and p_payment_status not in ('awaiting_proof','pending_verification','verified','rejected','cash_due','cash_received') then raise exception 'Invalid payment filter' using errcode='22023'; end if;
 if p_fulfillment_status is not null and p_fulfillment_status not in ('pending','accepted','processing','ready','out_for_delivery','completed','cancelled') then raise exception 'Invalid fulfilment filter' using errcode='22023'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true)
    or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner_id) then raise exception 'Business access denied' using errcode='42501'; end if;
 select coalesce(jsonb_agg(q.row_data order by q.created_at desc),'[]'::jsonb) into v_result from (
  select o.created_at,jsonb_build_object('order_id',o.id,'order_number',o.order_number,'business_id',o.business_id,'business_name',b.name_en,
   'customer_name',o.customer_name,'phone',o.phone_e164,'delivery_address',o.delivery_address,'area_id',o.area_id,'area_name_en',a.name_en,'area_name_ur',a.name_ur,
   'items_subtotal_pkr',o.items_subtotal_pkr,'delivery_fee_pkr',o.delivery_fee_pkr,'total_pkr',o.total_pkr,'payment_method',o.payment_method,
   'payment_status',o.payment_status,'fulfillment_status',o.fulfillment_status,'item_count',(select count(*) from private.store_order_items oi where oi.order_id=o.id),
   'created_at',o.created_at,'updated_at',o.updated_at,'completed_at',o.completed_at,'cancelled_at',o.cancelled_at) as row_data
  from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id
  left join public.areas a on a.id=o.area_id where o.business_id=p_business_id
   and (p_payment_status is null or o.payment_status=p_payment_status) and (p_fulfillment_status is null or o.fulfillment_status=p_fulfillment_status)
  order by o.created_at desc limit p_limit offset p_offset
 ) q;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details) values(v_owner_id,'owner.store_orders_list_viewed','business',p_business_id::text,
  jsonb_build_object('payment_filter',p_payment_status,'fulfilment_filter',p_fulfillment_status,'returned',jsonb_array_length(v_result)));
 return v_result;
end $$;

create or replace function private.owner_get_store_order_detail(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype; v_business_name text; v_area_name_en text; v_area_name_ur text; v_items jsonb; v_evidence jsonb;
begin
 if v_owner_id is null or not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then raise exception 'Active Owner account required' using errcode='42501'; end if;
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id where o.id=p_order_id;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 select b.name_en,a.name_en,a.name_ur into v_business_name,v_area_name_en,v_area_name_ur from public.businesses b left join public.areas a on a.id=v_order.area_id where b.id=v_order.business_id;
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'product_name_en',i.product_name_en,'product_name_ur',i.product_name_ur,
  'variant_name_en',i.variant_name_en,'variant_name_ur',i.variant_name_ur,'quantity',i.quantity,'unit_price_pkr',i.unit_price_pkr,'line_total_pkr',i.line_total_pkr) order by i.created_at),'[]'::jsonb)
 into v_items from private.store_order_items i where i.order_id=p_order_id;
 select coalesce(jsonb_agg(jsonb_build_object('evidence_id',e.id,'transaction_reference',e.transaction_reference,'status',e.status,
  'size_bytes',e.size_bytes,'submitted_at',e.submitted_at,'reviewed_at',e.reviewed_at,'rejection_reason',e.rejection_reason) order by e.created_at desc),'[]'::jsonb)
 into v_evidence from private.store_order_payment_evidence e where e.order_id=p_order_id;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details) values(v_owner_id,'owner.store_order_viewed','store_order',p_order_id::text,jsonb_build_object('business_id',v_order.business_id));
 return jsonb_build_object('order',jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'business_id',v_order.business_id,
  'business_name',v_business_name,'customer_name',v_order.customer_name,'phone',v_order.phone_e164,'delivery_address',v_order.delivery_address,
  'area_id',v_order.area_id,'area_name_en',v_area_name_en,'area_name_ur',v_area_name_ur,'items_subtotal_pkr',v_order.items_subtotal_pkr,
  'delivery_fee_pkr',v_order.delivery_fee_pkr,'total_pkr',v_order.total_pkr,'payment_method',v_order.payment_method,'payment_status',v_order.payment_status,
  'fulfillment_status',v_order.fulfillment_status,'created_at',v_order.created_at,'updated_at',v_order.updated_at,'completed_at',v_order.completed_at,'cancelled_at',v_order.cancelled_at),
  'items',v_items,'evidence',v_evidence);
end $$;

create or replace function private.owner_update_store_order_fulfillment(p_order_id uuid,p_next_status text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype; v_allowed boolean:=false;
begin
 if v_owner_id is null or p_next_status not in ('accepted','processing','ready','out_for_delivery','completed','cancelled') then raise exception 'Invalid fulfilment request' using errcode='22023'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then raise exception 'Active Owner account required' using errcode='42501'; end if;
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id where o.id=p_order_id for update of o;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 v_allowed:=case v_order.fulfillment_status when 'pending' then p_next_status in ('accepted','cancelled')
  when 'accepted' then p_next_status in ('processing','cancelled') when 'processing' then p_next_status in ('ready','cancelled')
  when 'ready' then p_next_status in ('out_for_delivery','completed','cancelled')
  when 'out_for_delivery' then p_next_status in ('completed','cancelled') else false end;
 if not v_allowed then raise exception 'This fulfilment transition is not allowed' using errcode='22023'; end if;
 if p_next_status in ('processing','ready','out_for_delivery','completed') and v_order.payment_method<>'cod' and v_order.payment_status<>'verified' then raise exception 'Manual payment must be verified before fulfilment proceeds' using errcode='42501'; end if;
 if p_next_status='cancelled' and v_order.payment_status in ('pending_verification','verified','cash_received') then raise exception 'This order cannot be cancelled in its current payment state' using errcode='42501'; end if;
 update private.store_orders set fulfillment_status=p_next_status,
  completed_at=case when p_next_status='completed' then coalesce(completed_at,now()) else completed_at end,
  cancelled_at=case when p_next_status='cancelled' then coalesce(cancelled_at,now()) else cancelled_at end,updated_at=now() where id=p_order_id;
 if p_next_status in ('completed','cancelled') then
  update private.store_order_payment_evidence set retention_delete_after=coalesce(retention_delete_after,now()+interval '180 days'),updated_at=now()
  where order_id=p_order_id and status in ('submitted','verified','rejected');
 end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details) values(v_owner_id,'owner.store_order_fulfillment_updated','store_order',p_order_id::text,
  jsonb_build_object('business_id',v_order.business_id,'from',v_order.fulfillment_status,'to',p_next_status,'payment_status',v_order.payment_status));
 return jsonb_build_object('order_id',p_order_id,'fulfillment_status',p_next_status,'payment_status',v_order.payment_status);
end $$;

create or replace function private.owner_mark_store_order_cash_received(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype;
begin
 if v_owner_id is null or not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then raise exception 'Active Owner account required' using errcode='42501'; end if;
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id where o.id=p_order_id for update of o;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 if v_order.payment_method<>'cod' or v_order.fulfillment_status<>'completed' then raise exception 'Cash can be recorded only for a completed COD order' using errcode='42501'; end if;
 if v_order.payment_status='cash_received' then return jsonb_build_object('order_id',p_order_id,'payment_status','cash_received','replayed',true); end if;
 if v_order.payment_status<>'cash_due' then raise exception 'COD payment is not due' using errcode='42501'; end if;
 update private.store_orders set payment_status='cash_received',updated_at=now() where id=p_order_id;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details) values(v_owner_id,'owner.store_order_cash_received','store_order',p_order_id::text,jsonb_build_object('business_id',v_order.business_id,'total_pkr',v_order.total_pkr));
 return jsonb_build_object('order_id',p_order_id,'payment_status','cash_received','replayed',false);
end $$;

create or replace function private.admin_list_store_orders(p_admin_id uuid,p_business_id uuid default null,p_payment_status text default null,p_fulfillment_status text default null,p_limit integer default 50,p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_result jsonb;
begin
 if p_admin_id is null or p_limit<1 or p_limit>100 or p_offset<0 or p_offset>10000 then raise exception 'Invalid Admin order inspection request' using errcode='22023'; end if;
 if p_payment_status is not null and p_payment_status not in ('awaiting_proof','pending_verification','verified','rejected','cash_due','cash_received') then raise exception 'Invalid payment filter' using errcode='22023'; end if;
 if p_fulfillment_status is not null and p_fulfillment_status not in ('pending','accepted','processing','ready','out_for_delivery','completed','cancelled') then raise exception 'Invalid fulfilment filter' using errcode='22023'; end if;
 if not exists(select 1 from public.profiles p where p.id=p_admin_id and p.role='super_admin' and p.is_active=true) then raise exception 'Super Admin access required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(q.row_data order by q.created_at desc),'[]'::jsonb) into v_result from (
  select o.created_at,jsonb_build_object('order_id',o.id,'order_number',o.order_number,'business_id',b.id,'business_name',b.name_en,
   'owner_name',p.full_name,'customer_name',o.customer_name,'phone',o.phone_e164,'total_pkr',o.total_pkr,
   'payment_method',o.payment_method,'payment_status',o.payment_status,'fulfillment_status',o.fulfillment_status,
   'item_count',(select count(*) from private.store_order_items i where i.order_id=o.id),'created_at',o.created_at) as row_data
  from private.store_orders o join public.businesses b on b.id=o.business_id left join public.profiles p on p.id=b.owner_id
  where (p_business_id is null or o.business_id=p_business_id) and (p_payment_status is null or o.payment_status=p_payment_status)
   and (p_fulfillment_status is null or o.fulfillment_status=p_fulfillment_status)
  order by o.created_at desc limit p_limit offset p_offset
 ) q;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details) values(p_admin_id,'admin.store_orders_inspected','store_orders',coalesce(p_business_id::text,'all'),
  jsonb_build_object('payment_filter',p_payment_status,'fulfilment_filter',p_fulfillment_status,'returned',jsonb_array_length(v_result)));
 return v_result;
end $$;

create or replace function private.admin_get_store_order_detail(p_admin_id uuid,p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_order private.store_orders%rowtype; v_business_name text; v_owner_name text; v_area_name_en text; v_area_name_ur text; v_items jsonb; v_evidence jsonb;
begin
 if p_admin_id is null or not exists(select 1 from public.profiles p where p.id=p_admin_id and p.role='super_admin' and p.is_active=true) then raise exception 'Super Admin access required' using errcode='42501'; end if;
 select o.* into v_order from private.store_orders o where o.id=p_order_id;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 select b.name_en,p.full_name,a.name_en,a.name_ur into v_business_name,v_owner_name,v_area_name_en,v_area_name_ur
 from public.businesses b left join public.profiles p on p.id=b.owner_id left join public.areas a on a.id=v_order.area_id where b.id=v_order.business_id;
 select coalesce(jsonb_agg(jsonb_build_object('product_name_en',i.product_name_en,'product_name_ur',i.product_name_ur,
  'variant_name_en',i.variant_name_en,'variant_name_ur',i.variant_name_ur,'quantity',i.quantity,'unit_price_pkr',i.unit_price_pkr,'line_total_pkr',i.line_total_pkr) order by i.created_at),'[]'::jsonb)
 into v_items from private.store_order_items i where i.order_id=p_order_id;
 select coalesce(jsonb_agg(jsonb_build_object('evidence_id',e.id,'transaction_reference',e.transaction_reference,'status',e.status,
  'size_bytes',e.size_bytes,'submitted_at',e.submitted_at,'reviewed_at',e.reviewed_at,'rejection_reason',e.rejection_reason) order by e.created_at desc),'[]'::jsonb)
 into v_evidence from private.store_order_payment_evidence e where e.order_id=p_order_id;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details) values(p_admin_id,'admin.store_order_detail_inspected','store_order',p_order_id::text,jsonb_build_object('business_id',v_order.business_id));
 return jsonb_build_object('order',jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'business_id',v_order.business_id,
  'business_name',v_business_name,'owner_name',v_owner_name,'customer_name',v_order.customer_name,'phone',v_order.phone_e164,
  'delivery_address',v_order.delivery_address,'area_name_en',v_area_name_en,'area_name_ur',v_area_name_ur,
  'items_subtotal_pkr',v_order.items_subtotal_pkr,'delivery_fee_pkr',v_order.delivery_fee_pkr,'total_pkr',v_order.total_pkr,
  'payment_method',v_order.payment_method,'payment_status',v_order.payment_status,'fulfillment_status',v_order.fulfillment_status,
  'created_at',v_order.created_at,'completed_at',v_order.completed_at,'cancelled_at',v_order.cancelled_at),'items',v_items,'evidence',v_evidence);
end $$;

create or replace function private.service_role_get_admin_store_payment_proof(p_admin_id uuid,p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_order private.store_orders%rowtype; v_evidence private.store_order_payment_evidence%rowtype;
begin
 if p_admin_id is null or not exists(select 1 from public.profiles p where p.id=p_admin_id and p.role='super_admin' and p.is_active=true) then raise exception 'Super Admin access required' using errcode='42501'; end if;
 select o.* into v_order from private.store_orders o where o.id=p_order_id;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 select e.* into v_evidence from private.store_order_payment_evidence e where e.order_id=p_order_id and e.status in ('submitted','verified','rejected') order by e.created_at desc limit 1;
 if not found then raise exception 'Payment evidence is not available' using errcode='P0002'; end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details) values(p_admin_id,'admin.store_payment_proof_viewed','store_order',p_order_id::text,jsonb_build_object('business_id',v_order.business_id,'evidence_id',v_evidence.id));
 return jsonb_build_object('order_id',p_order_id,'business_id',v_order.business_id,'evidence_id',v_evidence.id,'object_key',v_evidence.object_key,'size_bytes',v_evidence.size_bytes);
end $$;

create or replace function public.owner_list_store_orders(p_business_id uuid,p_payment_status text default null,p_fulfillment_status text default null,p_limit integer default 50,p_offset integer default 0)
returns jsonb language sql security invoker set search_path='' as $$ select private.owner_list_store_orders(p_business_id,p_payment_status,p_fulfillment_status,p_limit,p_offset); $$;
create or replace function public.owner_get_store_order_detail(p_order_id uuid)
returns jsonb language sql security invoker set search_path='' as $$ select private.owner_get_store_order_detail(p_order_id); $$;
create or replace function public.owner_update_store_order_fulfillment(p_order_id uuid,p_next_status text)
returns jsonb language sql security invoker set search_path='' as $$ select private.owner_update_store_order_fulfillment(p_order_id,p_next_status); $$;
create or replace function public.owner_mark_store_order_cash_received(p_order_id uuid)
returns jsonb language sql security invoker set search_path='' as $$ select private.owner_mark_store_order_cash_received(p_order_id); $$;
create or replace function public.admin_list_store_orders(p_admin_id uuid,p_business_id uuid default null,p_payment_status text default null,p_fulfillment_status text default null,p_limit integer default 50,p_offset integer default 0)
returns jsonb language sql security invoker set search_path='' as $$ select private.admin_list_store_orders(p_admin_id,p_business_id,p_payment_status,p_fulfillment_status,p_limit,p_offset); $$;
create or replace function public.admin_get_store_order_detail(p_admin_id uuid,p_order_id uuid)
returns jsonb language sql security invoker set search_path='' as $$ select private.admin_get_store_order_detail(p_admin_id,p_order_id); $$;
create or replace function public.service_role_get_admin_store_payment_proof(p_admin_id uuid,p_order_id uuid)
returns jsonb language sql security invoker set search_path='' as $$ select private.service_role_get_admin_store_payment_proof(p_admin_id,p_order_id); $$;

revoke all on function private.owner_list_store_orders(uuid,text,text,integer,integer) from public,anon;
revoke all on function private.owner_get_store_order_detail(uuid) from public,anon;
revoke all on function private.owner_update_store_order_fulfillment(uuid,text) from public,anon;
revoke all on function private.owner_mark_store_order_cash_received(uuid) from public,anon;
revoke all on function private.admin_list_store_orders(uuid,uuid,text,text,integer,integer) from public,anon,authenticated;
revoke all on function private.admin_get_store_order_detail(uuid,uuid) from public,anon,authenticated;
revoke all on function private.service_role_get_admin_store_payment_proof(uuid,uuid) from public,anon,authenticated;
grant execute on function private.owner_list_store_orders(uuid,text,text,integer,integer) to authenticated,service_role;
grant execute on function private.owner_get_store_order_detail(uuid) to authenticated,service_role;
grant execute on function private.owner_update_store_order_fulfillment(uuid,text) to authenticated,service_role;
grant execute on function private.owner_mark_store_order_cash_received(uuid) to authenticated,service_role;
grant execute on function private.admin_list_store_orders(uuid,uuid,text,text,integer,integer) to service_role;
grant execute on function private.admin_get_store_order_detail(uuid,uuid) to service_role;
grant execute on function private.service_role_get_admin_store_payment_proof(uuid,uuid) to service_role;

revoke all on function public.owner_list_store_orders(uuid,text,text,integer,integer) from public,anon;
revoke all on function public.owner_get_store_order_detail(uuid) from public,anon;
revoke all on function public.owner_update_store_order_fulfillment(uuid,text) from public,anon;
revoke all on function public.owner_mark_store_order_cash_received(uuid) from public,anon;
revoke all on function public.admin_list_store_orders(uuid,uuid,text,text,integer,integer) from public,anon,authenticated;
revoke all on function public.admin_get_store_order_detail(uuid,uuid) from public,anon,authenticated;
revoke all on function public.service_role_get_admin_store_payment_proof(uuid,uuid) from public,anon,authenticated;
grant execute on function public.owner_list_store_orders(uuid,text,text,integer,integer) to authenticated;
grant execute on function public.owner_get_store_order_detail(uuid) to authenticated;
grant execute on function public.owner_update_store_order_fulfillment(uuid,text) to authenticated;
grant execute on function public.owner_mark_store_order_cash_received(uuid) to authenticated;
grant execute on function public.admin_list_store_orders(uuid,uuid,text,text,integer,integer) to service_role;
grant execute on function public.admin_get_store_order_detail(uuid,uuid) to service_role;
grant execute on function public.service_role_get_admin_store_payment_proof(uuid,uuid) to service_role;
commit;
