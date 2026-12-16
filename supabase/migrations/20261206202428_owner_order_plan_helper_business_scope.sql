create or replace function private.owner_require_order_plan(p_order_id uuid,p_minimum_plan text)
returns text language plpgsql stable security definer set search_path=''
as $function$
declare v_business_id uuid; v_owner_id uuid:=auth.uid();
begin
 if v_owner_id is null or not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then
  raise exception 'Active Owner account required' using errcode='42501';
 end if;
 select o.business_id into v_business_id
 from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id
 where o.id=p_order_id;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 return private.owner_require_business_plan(v_business_id,p_minimum_plan);
end $function$;