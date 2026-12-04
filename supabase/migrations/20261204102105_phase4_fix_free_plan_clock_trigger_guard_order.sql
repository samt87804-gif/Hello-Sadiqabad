create or replace function private.initialize_free_plan_clock()
returns trigger language plpgsql set search_path to ''
as $function$
begin
 if tg_op='UPDATE' and new.free_plan_started_at is distinct from old.free_plan_started_at
    and current_user not in ('postgres','supabase_admin','service_role') then
  raise exception 'Free plan validity is managed by the subscription lifecycle';
 end if;
 if new.status='published' and new.plan_code='free' and new.free_plan_started_at is null then
  new.free_plan_started_at:=coalesce(new.published_at,now());
 end if;
 return new;
end;
$function$;
