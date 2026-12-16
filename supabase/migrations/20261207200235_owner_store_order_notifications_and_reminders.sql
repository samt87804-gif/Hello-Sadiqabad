-- Business-scoped Owner Store Order notifications and idempotent scheduled reminders.
begin;

alter table public.notifications
  add column if not exists business_id uuid references public.businesses(id) on delete restrict,
  add column if not exists store_order_id uuid references private.store_orders(id) on delete restrict,
  add column if not exists dedupe_key text,
  add column if not exists business_name_en text,
  add column if not exists business_name_ur text;
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type = any (array['inquiry','review','listing_status','plan_expiring','claim','general','store_order']::text[]));
create unique index if not exists notifications_dedupe_key_uidx on public.notifications(dedupe_key) where dedupe_key is not null;
create index if not exists notifications_business_created_idx on public.notifications(business_id, created_at desc) where business_id is not null;
create index if not exists store_orders_owner_notification_due_idx on private.store_orders(fulfillment_status, payment_status, created_at) where deleted_at is null;

create table if not exists private.owner_store_notification_preferences (
 business_id uuid primary key references public.businesses(id) on delete cascade,
 owner_id uuid not null references public.profiles(id) on delete cascade,
 new_order_enabled boolean not null default true,
 payment_review_reminder_enabled boolean not null default true,
 missing_payment_proof_reminder_enabled boolean not null default true,
 unaccepted_order_reminder_enabled boolean not null default true,
 processing_delay_alert_enabled boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table private.owner_store_notification_preferences enable row level security;
revoke all on table private.owner_store_notification_preferences from public,anon,authenticated,service_role;

create table if not exists private.store_order_notification_state (
 order_id uuid primary key references private.store_orders(id) on delete cascade,
 business_id uuid not null references public.businesses(id) on delete restrict,
 fulfillment_status text not null,
 status_entered_at timestamptz not null default now()
);
alter table private.store_order_notification_state enable row level security;
revoke all on table private.store_order_notification_state from public,anon,authenticated,service_role;
insert into private.store_order_notification_state(order_id,business_id,fulfillment_status,status_entered_at)
select id,business_id,fulfillment_status,updated_at from private.store_orders where deleted_at is null
on conflict(order_id) do nothing;

create or replace function private.owner_get_store_notification_preferences(p_business_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_owner uuid:=auth.uid(); v_row private.owner_store_notification_preferences%rowtype;
begin
 if v_owner is null or not exists(select 1 from public.profiles p where p.id=v_owner and p.role='owner' and p.is_active=true)
  or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner) then
  raise exception 'Business access denied' using errcode='42501';
 end if;
 select * into v_row from private.owner_store_notification_preferences where business_id=p_business_id and owner_id=v_owner;
 return jsonb_build_object('business_id',p_business_id,
  'new_order_enabled',coalesce(v_row.new_order_enabled,true),
  'payment_review_reminder_enabled',coalesce(v_row.payment_review_reminder_enabled,true),
  'missing_payment_proof_reminder_enabled',coalesce(v_row.missing_payment_proof_reminder_enabled,true),
  'unaccepted_order_reminder_enabled',coalesce(v_row.unaccepted_order_reminder_enabled,true),
  'processing_delay_alert_enabled',coalesce(v_row.processing_delay_alert_enabled,true));
end
$function$;

create or replace function private.owner_save_store_notification_preferences(
 p_business_id uuid,p_new_order_enabled boolean,p_payment_review_reminder_enabled boolean,
 p_missing_payment_proof_reminder_enabled boolean,p_unaccepted_order_reminder_enabled boolean,
 p_processing_delay_alert_enabled boolean
) returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_owner uuid:=auth.uid();
begin
 if v_owner is null or not exists(select 1 from public.profiles p where p.id=v_owner and p.role='owner' and p.is_active=true)
  or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner) then
  raise exception 'Business access denied' using errcode='42501';
 end if;
 if p_business_id is null or p_new_order_enabled is null or p_payment_review_reminder_enabled is null
  or p_missing_payment_proof_reminder_enabled is null or p_unaccepted_order_reminder_enabled is null
  or p_processing_delay_alert_enabled is null then
  raise exception 'All notification preferences are required' using errcode='22023';
 end if;
 insert into private.owner_store_notification_preferences(
  business_id,owner_id,new_order_enabled,payment_review_reminder_enabled,
  missing_payment_proof_reminder_enabled,unaccepted_order_reminder_enabled,processing_delay_alert_enabled,updated_at
 ) values (p_business_id,v_owner,p_new_order_enabled,p_payment_review_reminder_enabled,
  p_missing_payment_proof_reminder_enabled,p_unaccepted_order_reminder_enabled,p_processing_delay_alert_enabled,now())
 on conflict(business_id) do update set
  new_order_enabled=excluded.new_order_enabled,
  payment_review_reminder_enabled=excluded.payment_review_reminder_enabled,
  missing_payment_proof_reminder_enabled=excluded.missing_payment_proof_reminder_enabled,
  unaccepted_order_reminder_enabled=excluded.unaccepted_order_reminder_enabled,
  processing_delay_alert_enabled=excluded.processing_delay_alert_enabled,updated_at=now()
 where private.owner_store_notification_preferences.owner_id=v_owner;
 if not found then raise exception 'Business access denied' using errcode='42501'; end if;
 return private.owner_get_store_notification_preferences(p_business_id);
end
$function$;

create or replace function public.owner_get_store_notification_preferences(p_business_id uuid)
returns jsonb language plpgsql security invoker set search_path=''
as $function$ begin return private.owner_get_store_notification_preferences(p_business_id); end $function$;
create or replace function public.owner_save_store_notification_preferences(
 p_business_id uuid,p_new_order_enabled boolean,p_payment_review_reminder_enabled boolean,
 p_missing_payment_proof_reminder_enabled boolean,p_unaccepted_order_reminder_enabled boolean,
 p_processing_delay_alert_enabled boolean
) returns jsonb language plpgsql security invoker set search_path=''
as $function$ begin
 return private.owner_save_store_notification_preferences(p_business_id,p_new_order_enabled,p_payment_review_reminder_enabled,
  p_missing_payment_proof_reminder_enabled,p_unaccepted_order_reminder_enabled,p_processing_delay_alert_enabled);
end $function$;
revoke all on function private.owner_get_store_notification_preferences(uuid) from public,anon,authenticated,service_role;
revoke all on function private.owner_save_store_notification_preferences(uuid,boolean,boolean,boolean,boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function private.owner_get_store_notification_preferences(uuid) to authenticated;
grant execute on function private.owner_save_store_notification_preferences(uuid,boolean,boolean,boolean,boolean,boolean) to authenticated;
revoke all on function public.owner_get_store_notification_preferences(uuid) from public,anon,authenticated;
grant execute on function public.owner_get_store_notification_preferences(uuid) to authenticated;
revoke all on function public.owner_save_store_notification_preferences(uuid,boolean,boolean,boolean,boolean,boolean) from public,anon,authenticated;
grant execute on function public.owner_save_store_notification_preferences(uuid,boolean,boolean,boolean,boolean,boolean) to authenticated;

create or replace function private.create_owner_store_order_notification()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_owner uuid; v_business_name text; v_business_name_ur text; v_enabled boolean;
begin
 if new.order_source<>'guest' or new.deleted_at is not null then return new; end if;
 select b.owner_id,b.name_en,b.name_ur into v_owner,v_business_name,v_business_name_ur from public.businesses b where b.id=new.business_id;
 if v_owner is null or not exists(select 1 from public.profiles p where p.id=v_owner and p.role='owner' and p.is_active=true) then return new; end if;
 select coalesce(p.new_order_enabled,true) into v_enabled from (select 1) seed
 left join private.owner_store_notification_preferences p on p.business_id=new.business_id and p.owner_id=v_owner;
 if not coalesce(v_enabled,true) then return new; end if;
 insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,business_id,store_order_id,dedupe_key,business_name_en,business_name_ur)
 values(v_owner,'store_order','New store order','نیا اسٹور آرڈر','Order '||new.order_number||' has been placed.',
  'آرڈر نمبر '||new.order_number||' موصول ہوا ہے۔','/owner/orders',false,new.business_id,new.id,
  'store-order:'||new.id::text||':new',v_business_name,v_business_name_ur)
 on conflict(dedupe_key) where dedupe_key is not null do nothing;
 return new;
end
$function$;
revoke all on function private.create_owner_store_order_notification() from public,anon,authenticated,service_role;
create trigger store_orders_owner_new_notification after insert on private.store_orders
for each row execute function private.create_owner_store_order_notification();

create or replace function private.track_store_order_notification_status()
returns trigger language plpgsql set search_path=''
as $function$
begin
 if tg_op='INSERT' then
  insert into private.store_order_notification_state(order_id,business_id,fulfillment_status,status_entered_at)
  values(new.id,new.business_id,new.fulfillment_status,new.created_at)
  on conflict(order_id) do update set business_id=excluded.business_id,fulfillment_status=excluded.fulfillment_status,status_entered_at=excluded.status_entered_at;
 elsif new.fulfillment_status is distinct from old.fulfillment_status then
  insert into private.store_order_notification_state(order_id,business_id,fulfillment_status,status_entered_at)
  values(new.id,new.business_id,new.fulfillment_status,now())
  on conflict(order_id) do update set business_id=excluded.business_id,fulfillment_status=excluded.fulfillment_status,status_entered_at=excluded.status_entered_at;
 end if;
 return new;
end
$function$;
revoke all on function private.track_store_order_notification_status() from public,anon,authenticated,service_role;
create trigger store_orders_track_notification_status after insert or update of fulfillment_status on private.store_orders
for each row execute function private.track_store_order_notification_status();

create or replace function private.process_owner_store_order_notifications()
returns integer language plpgsql security definer set search_path=''
as $function$
declare v_count integer:=0; v_added integer;
begin
 insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,business_id,store_order_id,dedupe_key,business_name_en,business_name_ur)
 select b.owner_id,'store_order','Payment proof needs review','ادائیگی کا ثبوت چیک کریں',
  'Payment proof for order '||o.order_number||' has been waiting for 1 hour.',
  'آرڈر نمبر '||o.order_number||' کا ادائیگی ثبوت ایک گھنٹے سے زیرِ التوا ہے۔','/owner/orders',false,o.business_id,o.id,
  'store-order:'||o.id::text||':proof-review',b.name_en,b.name_ur
 from private.store_orders o join public.businesses b on b.id=o.business_id
 left join private.owner_store_notification_preferences p on p.business_id=o.business_id and p.owner_id=b.owner_id
 where o.deleted_at is null and o.payment_status='pending_verification' and coalesce(p.payment_review_reminder_enabled,true)
  and exists(select 1 from private.store_order_payment_evidence e where e.order_id=o.id and e.status='submitted' and e.submitted_at<=now()-interval '1 hour')
 order by o.created_at limit 500 on conflict(dedupe_key) where dedupe_key is not null do nothing;
 get diagnostics v_added = row_count; v_count:=v_count+v_added;

 insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,business_id,store_order_id,dedupe_key,business_name_en,business_name_ur)
 select b.owner_id,'store_order','Payment proof is still missing','ادائیگی کا ثبوت ابھی موصول نہیں ہوا',
  'Online payment proof for order '||o.order_number||' has not been submitted within 2 hours.',
  'آرڈر نمبر '||o.order_number||' کے لیے دو گھنٹے میں ادائیگی کا ثبوت جمع نہیں ہوا۔','/owner/orders',false,o.business_id,o.id,
  'store-order:'||o.id::text||':proof-missing',b.name_en,b.name_ur
 from private.store_orders o join public.businesses b on b.id=o.business_id
 left join private.owner_store_notification_preferences p on p.business_id=o.business_id and p.owner_id=b.owner_id
 where o.deleted_at is null and o.payment_status='awaiting_proof' and o.payment_method in ('bank_transfer','jazzcash','easypaisa')
  and o.created_at<=now()-interval '2 hours' and coalesce(p.missing_payment_proof_reminder_enabled,true)
  and not exists(select 1 from private.store_order_payment_evidence e where e.order_id=o.id and e.status in ('submitted','verified'))
 order by o.created_at limit 500 on conflict(dedupe_key) where dedupe_key is not null do nothing;
 get diagnostics v_added = row_count; v_count:=v_count+v_added;

 insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,business_id,store_order_id,dedupe_key,business_name_en,business_name_ur)
 select b.owner_id,'store_order','Order is awaiting acceptance','آرڈر قبول ہونے کا منتظر ہے',
  'Order '||o.order_number||' has not been accepted within 30 minutes.',
  'آرڈر نمبر '||o.order_number||' تیس منٹ میں قبول نہیں ہوا۔','/owner/orders',false,o.business_id,o.id,
  'store-order:'||o.id::text||':unaccepted',b.name_en,b.name_ur
 from private.store_orders o join public.businesses b on b.id=o.business_id
 left join private.owner_store_notification_preferences p on p.business_id=o.business_id and p.owner_id=b.owner_id
 where o.deleted_at is null and o.fulfillment_status='pending' and o.created_at<=now()-interval '30 minutes'
  and coalesce(p.unaccepted_order_reminder_enabled,true)
 order by o.created_at limit 500 on conflict(dedupe_key) where dedupe_key is not null do nothing;
 get diagnostics v_added = row_count; v_count:=v_count+v_added;

 insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,business_id,store_order_id,dedupe_key,business_name_en,business_name_ur)
 select b.owner_id,'store_order','Processing order is delayed','آرڈر کی تیاری میں تاخیر',
  'Order '||o.order_number||' has remained in processing for 24 hours.',
  'آرڈر نمبر '||o.order_number||' چوبیس گھنٹے سے تیاری میں ہے۔','/owner/orders',false,o.business_id,o.id,
  'store-order:'||o.id::text||':processing-delayed',b.name_en,b.name_ur
 from private.store_orders o join private.store_order_notification_state s on s.order_id=o.id and s.business_id=o.business_id
 join public.businesses b on b.id=o.business_id
 left join private.owner_store_notification_preferences p on p.business_id=o.business_id and p.owner_id=b.owner_id
 where o.deleted_at is null and o.fulfillment_status='processing' and s.fulfillment_status='processing'
  and s.status_entered_at<=now()-interval '24 hours' and coalesce(p.processing_delay_alert_enabled,true)
 order by s.status_entered_at limit 500 on conflict(dedupe_key) where dedupe_key is not null do nothing;
 get diagnostics v_added = row_count; v_count:=v_count+v_added;
 return v_count;
end
$function$;
revoke all on function private.process_owner_store_order_notifications() from public,anon,authenticated,service_role;
grant execute on function private.process_owner_store_order_notifications() to postgres;
select cron.schedule('owner-store-order-notification-reminders','* * * * *',$$select private.process_owner_store_order_notifications();$$);
commit;
