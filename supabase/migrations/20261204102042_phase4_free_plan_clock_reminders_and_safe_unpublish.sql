begin;
alter table public.businesses add column if not exists free_plan_started_at timestamptz;
update public.businesses set free_plan_started_at=published_at
where status='published' and plan_code='free' and free_plan_started_at is null and published_at is not null;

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

drop trigger if exists businesses_initialize_free_plan_clock on public.businesses;
create trigger businesses_initialize_free_plan_clock
before insert or update of status,plan_code,free_plan_started_at
on public.businesses for each row execute function private.initialize_free_plan_clock();

create table if not exists private.plan_lifecycle_events (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete cascade,
 event_code text not null,
 event_date date not null,
 created_at timestamptz not null default now(),
 unique(business_id,event_code,event_date)
);
alter table private.plan_lifecycle_events enable row level security;
revoke all on private.plan_lifecycle_events from anon,authenticated;
grant all on private.plan_lifecycle_events to service_role;
create index if not exists plan_lifecycle_events_business_idx on private.plan_lifecycle_events(business_id,created_at desc);
create index if not exists businesses_free_plan_lifecycle_idx on public.businesses(status,plan_code,free_plan_started_at)
where status='published' and plan_code='free';

create or replace function public.expire_plans_and_offers()
returns void language plpgsql security definer set search_path to ''
as $function$
declare v_business record; v_expiry_date date; v_days_left integer; v_event_code text; v_inserted uuid;
begin
 update public.businesses set plan_code='free',plan_expires_at=null,free_plan_started_at=now(),updated_at=now()
 where plan_expires_at is not null and plan_expires_at<now() and plan_code<>'free';
 update public.offers set status='expired',updated_at=now() where status='active' and valid_to<current_date;
 for v_business in
  select b.id,b.owner_id,b.name_en,b.free_plan_started_at,
   (b.free_plan_started_at at time zone 'Asia/Karachi')::date + interval '6 months' as expiry_date
  from public.businesses b
  where b.status='published' and b.plan_code='free' and b.free_plan_started_at is not null
 loop
  v_expiry_date:=v_business.expiry_date::date;
  v_days_left:=v_expiry_date-(now() at time zone 'Asia/Karachi')::date;
  v_event_code:=case v_days_left when 10 then 'free_expiry_10' when 7 then 'free_expiry_7'
   when 3 then 'free_expiry_3' when 1 then 'free_expiry_1' else null end;
  if v_event_code is not null then
   v_inserted:=null;
   insert into private.plan_lifecycle_events(business_id,event_code,event_date)
   values(v_business.id,v_event_code,(now() at time zone 'Asia/Karachi')::date)
   on conflict(business_id,event_code,event_date) do nothing returning id into v_inserted;
   if v_inserted is not null then
    insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
    select recipients.user_id,'general','Your Free listing expires in '||v_days_left||' days',
     'آپ کی مفت لسٹنگ '||v_days_left||' دن میں ختم ہو رہی ہے',
     'Your Free listing "'||v_business.name_en||'" is due to expire on '||to_char(v_expiry_date,'DD Mon YYYY')||'. Contact Admin to choose a paid plan.',
     'آپ کی مفت لسٹنگ کی مدت ختم ہونے والی ہے۔ مزید معلومات کے لیے انتظامیہ سے رابطہ کریں۔',
     '/owner/plan',false,now()
    from (select v_business.owner_id as user_id where v_business.owner_id is not null
      union select p.id from public.profiles p where p.role='super_admin' and p.is_active=true) recipients;
   end if;
  end if;
  if now() >= ((v_expiry_date::timestamp + interval '7 days') at time zone 'Asia/Karachi') then
   v_inserted:=null;
   insert into private.plan_lifecycle_events(business_id,event_code,event_date)
   values(v_business.id,'free_expired_unpublished',(now() at time zone 'Asia/Karachi')::date)
   on conflict(business_id,event_code,event_date) do nothing returning id into v_inserted;
   if v_inserted is not null then
    update public.businesses set status='suspended',updated_at=now()
    where id=v_business.id and status='published' and plan_code='free';
    insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
    select recipients.user_id,'general','Your Free listing has been unpublished',
     'آپ کی مفت لسٹنگ عارضی طور پر غیر شائع کر دی گئی ہے',
     'The six-month Free period and seven-day grace period for "'||v_business.name_en||'" have ended. Your business data remains saved. Contact Admin to republish.',
     'مفت پلان اور رعایتی مدت ختم ہو گئی ہے۔ آپ کا کاروباری ڈیٹا محفوظ ہے۔ دوبارہ شائع کرنے کے لیے انتظامیہ سے رابطہ کریں۔',
     '/owner/plan',false,now()
    from (select v_business.owner_id as user_id where v_business.owner_id is not null
      union select p.id from public.profiles p where p.role='super_admin' and p.is_active=true) recipients;
   end if;
  end if;
 end loop;
end;
$function$;
commit;
