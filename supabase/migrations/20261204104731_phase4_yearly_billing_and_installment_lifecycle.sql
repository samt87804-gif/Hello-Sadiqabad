-- Phase 4: yearly Owner billing, installment ledger and scheduled reminders/default.
begin;
alter table public.plans add column if not exists monthly_price_pkr numeric(12,2), add column if not exists yearly_price_pkr numeric(12,2);
update public.plans set monthly_price_pkr=case code when 'basic' then 500 when 'premium' then 1200 else 0 end,
 yearly_price_pkr=case code when 'basic' then 4500 when 'premium' then 9999 else 0 end,updated_at=now()
where code in ('free','basic','premium');
alter table private.plan_assignments add column if not exists billing_cycle text not null default 'monthly';
do $$ begin
 if not exists(select 1 from pg_constraint where conname='plan_assignments_billing_cycle_check' and conrelid='private.plan_assignments'::regclass) then
  alter table private.plan_assignments add constraint plan_assignments_billing_cycle_check check(billing_cycle in('monthly','yearly'));
 end if;
end $$;
create table if not exists private.plan_installments(
 id uuid primary key default gen_random_uuid(),
 assignment_id uuid not null references private.plan_assignments(id) on delete restrict,
 installment_no smallint not null check(installment_no between 1 and 3),
 percentage numeric(5,2) not null check(percentage in(40,30)),
 amount_pkr numeric(12,2) not null check(amount_pkr>0),
 due_date date not null,
 status text not null default 'pending' check(status in('pending','overdue','paid','defaulted')),
 paid_at timestamptz,created_at timestamptz not null default now(),
 unique(assignment_id,installment_no)
);
create index if not exists plan_installments_due_idx on private.plan_installments(status,due_date) where status in('pending','overdue');
create index if not exists plan_installments_assignment_idx on private.plan_installments(assignment_id,installment_no);
alter table private.plan_installments enable row level security;
revoke all on private.plan_installments from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.sync_plan_installments_after_finance(p_assignment_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_received numeric(12,2);
  v_item record;
  v_cumulative numeric(12,2) := 0;
  v_today date := (now() at time zone 'Asia/Karachi')::date;
begin
  if p_assignment_id is null then return; end if;

  select coalesce(sum(r.amount_pkr + coalesce(x.delta,0)),0)
    into v_received
  from private.plan_receipts r
  left join lateral (
    select sum(a.delta_pkr) delta
    from private.plan_receipt_adjustments a
    where a.receipt_id=r.id
  ) x on true
  where r.assignment_id=p_assignment_id;

  for v_item in
    select id,amount_pkr,due_date,status
    from private.plan_installments
    where assignment_id=p_assignment_id
    order by installment_no
  loop
    v_cumulative := v_cumulative + v_item.amount_pkr;
    if v_received >= v_cumulative then
      update private.plan_installments
      set status='paid',paid_at=coalesce(paid_at,now())
      where id=v_item.id and status<>'defaulted';
    elsif v_item.status<>'defaulted' then
      update private.plan_installments
      set status=case when v_item.due_date < v_today then 'overdue' else 'pending' end,
          paid_at=null
      where id=v_item.id;
    end if;
  end loop;
end;
$function$
;
revoke all on function private.sync_plan_installments_after_finance(uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION private.sync_plan_installments_after_receipt()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform private.sync_plan_installments_after_finance(new.assignment_id);
  return new;
end;
$function$
;
revoke all on function private.sync_plan_installments_after_receipt() from public,anon,authenticated,service_role;
drop trigger if exists plan_installments_sync_after_receipt on private.plan_receipts;
create trigger plan_installments_sync_after_receipt after insert on private.plan_receipts
for each row execute function private.sync_plan_installments_after_receipt();
drop trigger if exists plan_installments_sync_after_adjustment on private.plan_receipt_adjustments;
create trigger plan_installments_sync_after_adjustment after insert on private.plan_receipt_adjustments
for each row execute function private.sync_plan_installments_after_receipt();
CREATE OR REPLACE FUNCTION public.submit_plan_upgrade_request(p_business_id uuid, p_requested_plan text, p_payment_method text, p_transaction_reference text, p_owner_confirmed_paid boolean, p_note text, p_billing_cycle text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_business public.businesses%rowtype;
  v_current_plan text;
  v_cycle text := coalesce(p_billing_cycle,'monthly');
  v_total numeric(12,2);
  v_payment numeric(12,2);
  v_submission_id uuid;
begin
  if v_owner is null then raise exception 'Please sign in with your active Owner account'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_owner and p.role='owner' and p.is_active=true) then
    raise exception 'An active Owner account is required';
  end if;
  if p_requested_plan not in ('basic','premium') then raise exception 'Choose Basic or Premium'; end if;
  if v_cycle not in ('monthly','yearly') then raise exception 'Choose a valid billing cycle'; end if;
  if p_payment_method not in ('jazzcash','easypaisa','ubl') then raise exception 'Choose a valid payment method'; end if;
  if p_transaction_reference is null or char_length(btrim(p_transaction_reference))<4
     or char_length(btrim(p_transaction_reference))>120 then
    raise exception 'Enter the payment transaction/reference number';
  end if;
  if p_owner_confirmed_paid is distinct from true then
    raise exception 'Confirm that you have paid the required amount before sending the request';
  end if;
  if p_note is not null and char_length(p_note)>500 then raise exception 'Payment note is too long'; end if;

  select * into v_business
  from public.businesses b
  where b.id=p_business_id and b.owner_id=v_owner
  for update;
  if not found then raise exception 'This business is not linked to your Owner account'; end if;

  v_current_plan:=private.effective_plan(p_business_id);
  if v_current_plan='premium' and p_requested_plan='basic' then
    raise exception 'Your business already has Premium. Basic cannot replace Premium';
  end if;
  if not public.check_rate_limit('plan-upgrade:owner:'||v_owner::text,3,86400) then
    raise exception 'Too many plan requests. Please try again tomorrow';
  end if;
  if exists(select 1 from public.submissions s where s.business_id=p_business_id
    and s.type='plan_upgrade' and s.status in ('new','in_review')) then
    raise exception 'A plan payment request is already waiting for Admin review';
  end if;

  v_total:=case
    when p_requested_plan='basic' and v_cycle='monthly' then 500
    when p_requested_plan='premium' and v_cycle='monthly' then 1200
    when p_requested_plan='basic' and v_cycle='yearly' then 4500
    when p_requested_plan='premium' and v_cycle='yearly' then 9999
  end;
  v_payment:=case when v_cycle='yearly' then round(v_total*0.40,2) else v_total end;

  insert into public.submissions(type,business_id,payload,contact_name,contact_phone,submitted_by,status)
  values(
    'plan_upgrade',p_business_id,
    jsonb_build_object(
      'requested_plan',p_requested_plan,'billing_cycle',v_cycle,
      'total_price_pkr',v_total,'payment_amount_pkr',v_payment,
      'monthly_amount_pkr',case when v_cycle='monthly' then v_total else null end,
      'payment_method',p_payment_method,'transaction_reference',btrim(p_transaction_reference),
      'payment_status','owner_reported_paid','owner_confirmed_paid',true,
      'payment_verified',false,'note',nullif(btrim(p_note),'')
    ),
    null,null,v_owner,'new'
  )
  returning id into v_submission_id;

  return jsonb_build_object(
    'submission_id',v_submission_id,'status','new','requested_plan',p_requested_plan,
    'billing_cycle',v_cycle,'total_price_pkr',v_total,'payment_amount_pkr',v_payment
  );
end;
$function$
;
create or replace function public.submit_plan_upgrade_request(
 p_business_id uuid,p_requested_plan text,p_payment_method text,
 p_transaction_reference text,p_owner_confirmed_paid boolean,p_note text default null
) returns jsonb language plpgsql security definer set search_path to ''
as $function$
begin
 return public.submit_plan_upgrade_request(
  p_business_id,p_requested_plan,p_payment_method,p_transaction_reference,
  p_owner_confirmed_paid,p_note,'monthly'
 );
end;
$function$;;
CREATE OR REPLACE FUNCTION public.review_plan_upgrade_request(p_submission_id uuid, p_action text, p_admin_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_submission public.submissions%rowtype;
  v_payload jsonb;
  v_business public.businesses%rowtype;
  v_target_plan text;
  v_cycle text;
  v_total numeric(12,2);
  v_payment numeric(12,2);
  v_start timestamptz;
  v_expiry timestamptz;
begin
  if not private.staff_has_permission('moderation.review') then raise exception 'Permission denied'; end if;
  if p_action not in ('approve','reject') then raise exception 'Choose approve or reject'; end if;
  if p_admin_note is not null and char_length(p_admin_note)>1000 then raise exception 'Admin note is too long'; end if;

  select * into v_submission from public.submissions s
  where s.id=p_submission_id and s.type='plan_upgrade'
  for update;
  if not found or v_submission.status not in ('new','in_review') then
    raise exception 'Pending plan payment request not found';
  end if;

  v_payload:=v_submission.payload;
  v_target_plan:=v_payload->>'requested_plan';
  v_cycle:=coalesce(v_payload->>'billing_cycle','monthly');
  if v_target_plan not in ('basic','premium') or v_cycle not in ('monthly','yearly') then
    raise exception 'Plan or billing cycle is invalid';
  end if;

  v_total:=case
    when v_target_plan='basic' and v_cycle='monthly' then 500
    when v_target_plan='premium' and v_cycle='monthly' then 1200
    when v_target_plan='basic' and v_cycle='yearly' then 4500
    when v_target_plan='premium' and v_cycle='yearly' then 9999
  end;
  v_payment:=case when v_cycle='yearly' then round(v_total*0.40,2) else v_total end;

  if coalesce((v_payload->>'total_price_pkr')::numeric,v_total)<>v_total
     or coalesce((v_payload->>'payment_amount_pkr')::numeric,
       coalesce((v_payload->>'monthly_amount_pkr')::numeric,0))<>v_payment
     or v_payload->>'payment_status'<>'owner_reported_paid'
     or coalesce(v_payload->>'transaction_reference','')=''
     or coalesce((v_payload->>'owner_confirmed_paid')::boolean,false) is not true then
    raise exception 'Payment information is incomplete or does not match the selected plan';
  end if;

  select * into v_business from public.businesses b
  where b.id=v_submission.business_id
  for update;
  if not found or v_business.owner_id is distinct from v_submission.submitted_by then
    raise exception 'Business ownership changed; request needs manual review';
  end if;

  if p_action='approve' then
    if private.effective_plan(v_business.id)='premium' and v_target_plan='basic' then
      raise exception 'A Basic request cannot replace an active Premium plan';
    end if;

    v_start:=greatest(now(),coalesce(v_business.plan_expires_at,now()));
    v_expiry:=v_start+case when v_cycle='yearly' then interval '12 months' else interval '1 month' end;

    update public.businesses
    set plan_code=v_target_plan,plan_expires_at=v_expiry,updated_at=now()
    where id=v_business.id;

    v_payload:=v_payload||jsonb_build_object(
      'billing_cycle',v_cycle,
      'total_price_pkr',v_total,
      'payment_amount_pkr',v_payment,
      'payment_verified',true,
      'payment_verified_at',now(),
      'payment_verified_by',auth.uid(),
      'activated_at',now(),
      'plan_period_start',v_start,
      'plan_expires_at',v_expiry
    );
    perform set_config('app.plan_upgrade_review','true',true);
    update public.submissions
    set status='done',payload=v_payload,admin_note=nullif(btrim(p_admin_note),''),updated_at=now()
    where id=p_submission_id;

    insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
    values(
      v_submission.submitted_by,'general',
      'Your '||upper(v_target_plan)||' plan is now active',
      'آپ کا '||case v_target_plan when 'basic' then 'بیسک' else 'پریمیم' end||' پلان فعال ہو گیا ہے',
      'Your payment has been verified. Your '||v_cycle||' plan is active until '||
        to_char(v_expiry at time zone 'Asia/Karachi','DD Mon YYYY')||
        case when v_cycle='yearly' then '. Two remaining 30% instalments are scheduled.' else '.' end,
      'آپ کی ادائیگی کی تصدیق ہو گئی ہے۔ آپ کا پلان مقررہ تاریخ تک فعال ہے۔',
      '/owner/plan',false,now()
    );
  else
    v_payload:=v_payload||jsonb_build_object(
      'payment_verified',false,'payment_rejected_at',now(),'payment_rejected_by',auth.uid()
    );
    update public.submissions
    set status='rejected',payload=v_payload,
        admin_note=coalesce(nullif(btrim(p_admin_note),''),'Payment was not verified'),
        updated_at=now()
    where id=p_submission_id;
    insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
    values(
      v_submission.submitted_by,'general','Plan payment needs attention','پلان کی ادائیگی میں مسئلہ ہے',
      coalesce(nullif(btrim(p_admin_note),''),'Your payment could not be verified. Please contact Hello Sadiqabad support before submitting a new request.'),
      'آپ کی ادائیگی کی تصدیق نہیں ہو سکی۔ نئی درخواست بھیجنے سے پہلے ہیلپ ڈیسک سے رابطہ کریں۔',
      '/owner/plan',false,now()
    );
  end if;

  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(
    auth.uid(),'plan_upgrade.payment_'||p_action,'submissions',p_submission_id::text,
    jsonb_build_object(
      'business_id',v_submission.business_id,
      'submitted_by',v_submission.submitted_by,
      'requested_plan',v_target_plan,
      'billing_cycle',v_cycle,
      'total_price_pkr',v_total,
      'payment_amount_pkr',v_payment,
      'payment_method',v_payload->>'payment_method',
      'transaction_reference',v_payload->>'transaction_reference',
      'plan_expires_at',case when p_action='approve' then v_expiry else null end
    )
  );

  return jsonb_build_object(
    'submission_id',p_submission_id,
    'status',case when p_action='approve' then 'done' else 'rejected' end,
    'business_id',v_submission.business_id,
    'billing_cycle',v_cycle,
    'plan_expires_at',case when p_action='approve' then v_expiry else null end
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION private.record_verified_plan_upgrade_finance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_plan text;
  v_cycle text;
  v_total numeric(12,2);
  v_payment numeric(12,2);
  v_expiry timestamptz;
  v_start timestamptz;
  v_assignment_id uuid;
  v_method text;
  v_reference text;
  v_business_name text;
  v_verified_at timestamptz;
begin
  if new.type<>'plan_upgrade' or new.status<>'done' or old.status='done'
     or coalesce((new.payload->>'payment_verified')::boolean,false) is not true then
    return new;
  end if;

  v_plan:=new.payload->>'requested_plan';
  v_cycle:=coalesce(new.payload->>'billing_cycle','monthly');
  v_total:=coalesce((new.payload->>'total_price_pkr')::numeric,
    (new.payload->>'monthly_amount_pkr')::numeric);
  v_payment:=coalesce((new.payload->>'payment_amount_pkr')::numeric,v_total);
  v_expiry:=(new.payload->>'plan_expires_at')::timestamptz;
  v_start:=coalesce((new.payload->>'plan_period_start')::timestamptz,v_expiry-interval '1 month');
  v_method:=new.payload->>'payment_method';
  v_reference:=nullif(btrim(new.payload->>'transaction_reference'),'');
  v_verified_at:=coalesce((new.payload->>'payment_verified_at')::timestamptz,now());

  if v_plan not in ('basic','premium') or v_cycle not in ('monthly','yearly')
     or v_total<>(case when v_plan='basic' and v_cycle='monthly' then 500
       when v_plan='premium' and v_cycle='monthly' then 1200
       when v_plan='basic' and v_cycle='yearly' then 4500 else 9999 end)
     or v_payment<>(case when v_cycle='yearly' then round(v_total*0.40,2) else v_total end)
     or v_expiry is null or v_method not in ('jazzcash','easypaisa','ubl') or v_reference is null then
    raise exception 'Verified Owner plan payment is missing valid financial details';
  end if;

  select b.name_en into v_business_name
  from public.businesses b where b.id=new.business_id;
  if v_business_name is null then raise exception 'Business not found while recording verified plan payment'; end if;

  insert into private.plan_assignments(
    business_id,business_name,owner_id,plan_code,standard_price_pkr,agreed_fee_pkr,
    waived_amount_pkr,period_start,period_end,source,assignment_kind,
    source_submission_id,assigned_by,assigned_at,internal_note,billing_cycle
  ) values (
    new.business_id,v_business_name,new.submitted_by,v_plan,v_total,v_total,0,
    v_start,v_expiry,'owner_request',
    case when v_start>v_verified_at then 'renewal' else 'new' end,
    new.id,(new.payload->>'payment_verified_by')::uuid,v_verified_at,
    nullif(new.admin_note,''),v_cycle
  )
  on conflict(source_submission_id) do nothing
  returning id into v_assignment_id;

  if v_assignment_id is null then
    select a.id into v_assignment_id from private.plan_assignments a where a.source_submission_id=new.id;
  end if;

  insert into private.plan_receipts(
    assignment_id,business_id,business_name,owner_id,amount_pkr,payment_method,
    transaction_reference,received_at,recorded_by,receipt_source,source_submission_id,internal_note
  ) values (
    v_assignment_id,new.business_id,v_business_name,new.submitted_by,v_payment,v_method,v_reference,
    v_verified_at,(new.payload->>'payment_verified_by')::uuid,'owner_request',new.id,
    'Owner-submitted initial subscription payment verified by Admin'
  )
  on conflict(source_submission_id) do nothing;

  if v_cycle='yearly' then
    insert into private.plan_installments(
      assignment_id,installment_no,percentage,amount_pkr,due_date,status,paid_at
    ) values
      (v_assignment_id,1,40,round(v_total*0.40,2),(v_start at time zone 'Asia/Karachi')::date,'paid',v_verified_at),
      (v_assignment_id,2,30,round(v_total*0.30,2),((v_start at time zone 'Asia/Karachi')::date+interval '1 month')::date,'pending',null),
      (v_assignment_id,3,30,v_total-round(v_total*0.40,2)-round(v_total*0.30,2),
        ((v_start at time zone 'Asia/Karachi')::date+interval '2 months')::date,'pending',null)
    on conflict(assignment_id,installment_no) do nothing;
  end if;

  return new;
end;
$function$
;
create or replace function public.owner_plan_installment_schedule(p_business_id uuid)
returns jsonb language plpgsql stable security definer set search_path to ''
as $function$
declare v_owner uuid:=auth.uid(); v_assignment_id uuid; v_result jsonb;
begin
 if v_owner is null or not exists(select 1 from public.profiles p where p.id=v_owner and p.role='owner' and p.is_active=true)
 then raise exception 'Active Owner account required'; end if;
 if not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner)
 then raise exception 'This business is not linked to your Owner account'; end if;
 select a.id into v_assignment_id from private.plan_assignments a
 where a.business_id=p_business_id and a.owner_id=v_owner and a.billing_cycle='yearly'
 order by a.assigned_at desc limit 1;
 if v_assignment_id is null then return jsonb_build_object('assignment',null,'installments','[]'::jsonb); end if;
 select jsonb_build_object(
  'assignment',(select jsonb_build_object(
    'assignment_id',a.id,'plan_code',a.plan_code,'billing_cycle',a.billing_cycle,
    'total_price_pkr',a.agreed_fee_pkr,'period_start',a.period_start,'period_end',a.period_end,
    'received_pkr',coalesce(z.received,0),'outstanding_pkr',greatest(0,a.agreed_fee_pkr-coalesce(z.received,0))
   ) from private.plan_assignments a
   left join lateral(select sum(r.amount_pkr+coalesce(x.delta,0)) received from private.plan_receipts r
    left join lateral(select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id)x on true
    where r.assignment_id=a.id) z on true where a.id=v_assignment_id),
  'installments',coalesce((select jsonb_agg(jsonb_build_object(
    'installment_no',i.installment_no,'percentage',i.percentage,'amount_pkr',i.amount_pkr,
    'due_date',i.due_date,'status',i.status,'paid_at',i.paid_at) order by i.installment_no)
   from private.plan_installments i where i.assignment_id=v_assignment_id),'[]'::jsonb)
 ) into v_result;
 return v_result;
end;
$function$;;
revoke all on function public.owner_plan_installment_schedule(uuid) from public,anon;
grant execute on function public.owner_plan_installment_schedule(uuid) to authenticated;
CREATE OR REPLACE FUNCTION private.process_yearly_plan_installments()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_today date:=(now() at time zone 'Asia/Karachi')::date;
  v_row record;
  v_event_code text;
  v_event_date date;
  v_inserted uuid;
begin
  update private.plan_installments
  set status='overdue'
  where status='pending' and due_date<v_today;

  for v_row in
    select i.id,i.assignment_id,i.installment_no,i.due_date,
      a.business_id,a.owner_id,a.business_name,a.plan_code,a.period_end
    from private.plan_installments i
    join private.plan_assignments a on a.id=i.assignment_id
    join public.businesses b on b.id=a.business_id
    where i.installment_no>1 and i.status in ('pending','overdue')
      and b.plan_code=a.plan_code and b.plan_expires_at=a.period_end
      and b.plan_expires_at>now()
  loop
    v_event_code:=null;
    v_event_date:=v_today;
    if v_row.due_date-v_today=7 then
      v_event_code:='yearly_installment_'||v_row.installment_no||'_due_7d';
    elsif v_row.due_date=v_today then
      v_event_code:='yearly_installment_'||v_row.installment_no||'_due_today';
    elsif v_today>=v_row.due_date+10 then
      v_event_code:='yearly_installment_'||v_row.installment_no||'_grace_last_day';
      v_event_date:=v_row.due_date+10;
    end if;

    if v_event_code is not null then
      v_inserted:=null;
      insert into private.plan_lifecycle_events(business_id,event_code,event_date)
      values(v_row.business_id,v_event_code,v_event_date)
      on conflict(business_id,event_code,event_date) do nothing
      returning id into v_inserted;

      if v_inserted is not null then
        insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
        select recipients.user_id,'general',
          'Yearly plan installment '||v_row.installment_no||' reminder',
          'سالانہ پلان کی قسط کی یاد دہانی',
          case
            when v_event_code like '%due_7d' then 'Your 30% installment of Rs. '||v_row.installment_no::text||' is due in 7 days.'
            when v_event_code like '%due_today' then 'Your yearly plan installment of Rs. '||v_row.installment_no::text||' is due today. Please arrange payment.'
            else 'Today is the last day of the 10-day grace period for your unpaid yearly plan installment of Rs. '||v_row.installment_no::text||'.'
          end,
          'آپ کی سالانہ پلان کی قسط کی ادائیگی کی تاریخ قریب ہے۔ براہ کرم مقررہ وقت میں ادائیگی کریں۔',
          '/owner/plan',false,now()
        from (
          select v_row.owner_id as user_id where v_row.owner_id is not null
          union
          select p.id from public.profiles p where p.role='super_admin' and p.is_active=true
        ) recipients;
      end if;
    end if;

    if v_today>v_row.due_date+10 then
      v_inserted:=null;
      insert into private.plan_lifecycle_events(business_id,event_code,event_date)
      values(v_row.business_id,'yearly_installment_defaulted',v_today)
      on conflict(business_id,event_code,event_date) do nothing
      returning id into v_inserted;

      if v_inserted is not null then
        update public.businesses
        set plan_code='free',plan_expires_at=null,free_plan_started_at=now(),updated_at=now()
        where id=v_row.business_id and plan_code=v_row.plan_code and plan_expires_at=v_row.period_end;

        update private.plan_installments
        set status='defaulted'
        where assignment_id=v_row.assignment_id and status in ('pending','overdue');

        insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
        select recipients.user_id,'general',
          'Paid plan changed to Free after an unpaid installment',
          'قسط ادا نہ ہونے پر پلان فری میں تبدیل کر دیا گیا',
          'The 10-day grace period ended without verified payment. Your business remains published on Free entitlements and all saved data is preserved. Contact Admin for help.',
          'قسط کی رعایتی مدت ختم ہو گئی ہے۔ آپ کا کاروبار فری سہولیات کے ساتھ شائع رہے گا اور تمام ڈیٹا محفوظ ہے۔',
          '/owner/plan',false,now()
        from (
          select v_row.owner_id as user_id where v_row.owner_id is not null
          union
          select p.id from public.profiles p where p.role='super_admin' and p.is_active=true
        ) recipients;
      end if;
    end if;
  end loop;
end;
$function$
;
revoke all on function private.process_yearly_plan_installments() from public,anon,authenticated,service_role;
do $$ declare v_job record; begin
 for v_job in select jobid from cron.job where jobname='hello-sadiqabad-yearly-installments'
 loop perform cron.unschedule(v_job.jobid); end loop;
 perform cron.schedule('hello-sadiqabad-yearly-installments','5 21 * * *','select private.process_yearly_plan_installments();');
end $$;
revoke all on function public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text,text) from public,anon;
grant execute on function public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text,text) to authenticated;
revoke all on function public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text) from public,anon;
grant execute on function public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text) to authenticated;
revoke all on function public.review_plan_upgrade_request(uuid,text,text) from public,anon;
grant execute on function public.review_plan_upgrade_request(uuid,text,text) to authenticated;
commit;
