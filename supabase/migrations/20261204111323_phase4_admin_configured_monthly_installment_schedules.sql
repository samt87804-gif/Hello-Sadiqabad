-- Phase 4: Super Admin-configured monthly payment schedules per assignment.
-- This migration preserves the original one-month subscription period and immutable receipt ledger.
begin;

alter table private.plan_installments
  drop constraint if exists plan_installments_installment_no_check,
  drop constraint if exists plan_installments_percentage_check;
alter table private.plan_installments
  add constraint plan_installments_installment_no_check check (installment_no between 1 and 13),
  add constraint plan_installments_percentage_check check (percentage between 0 and 100);
create index if not exists plan_installments_due_status_idx on private.plan_installments(due_date,status);

create or replace function public.admin_finance_assignments(p_search text default null,p_plan text default null,p_source text default null)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_result jsonb;
begin
 if not private.is_super_admin() then raise exception 'Only Super Admin can view plan assignment history'; end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.assigned_at desc),'[]'::jsonb) into v_result
 from (
  select a.id assignment_id,a.business_id,a.business_name,a.owner_id,coalesce(p.full_name,'') owner_name,
   a.plan_code,a.billing_cycle,a.standard_price_pkr,a.agreed_fee_pkr,a.waived_amount_pkr,
   coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0) received_pkr,
   a.agreed_fee_pkr-coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0) outstanding_pkr,
   a.period_start,a.period_end,a.source,a.assignment_kind,a.assigned_at,
   coalesce(rec.full_name,'') assigned_by_name,a.internal_note,coalesce(s.installments,'[]'::jsonb) installments
  from private.plan_assignments a
  left join private.plan_receipts r on r.assignment_id=a.id
  left join lateral(select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id)x on true
  left join public.profiles p on p.id=a.owner_id
  left join public.profiles rec on rec.id=a.assigned_by
  left join lateral(
   select jsonb_agg(jsonb_build_object('installment_no',i.installment_no,'percentage',i.percentage,
    'amount_pkr',i.amount_pkr,'due_date',i.due_date,'status',i.status,'paid_at',i.paid_at)
    order by i.installment_no) installments
   from private.plan_installments i where i.assignment_id=a.id
  )s on true
  where (p_search is null or btrim(p_search)='' or a.business_name ilike '%'||btrim(p_search)||'%'
   or coalesce(p.full_name,'') ilike '%'||btrim(p_search)||'%')
   and (p_plan is null or p_plan='' or a.plan_code=p_plan)
   and (p_source is null or p_source='' or a.source=p_source)
  group by a.id,p.full_name,rec.full_name,s.installments
  order by a.assigned_at desc limit 1000
 )q;
 return v_result;
end; $$;

create or replace function public.admin_configure_monthly_plan_installments(
 p_assignment_id uuid,p_installment_count smallint,p_first_due_date date
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_assignment private.plan_assignments%rowtype;
 v_received numeric(12,2);
 v_outstanding numeric(12,2);
 v_each numeric(12,2);
 v_amount numeric(12,2);
 v_percentage numeric(7,2);
 v_first_paid_at timestamptz;
 v_today date:=(now() at time zone 'Asia/Karachi')::date;
 v_i integer;
begin
 if not private.is_super_admin() then raise exception 'Only Super Admin can configure monthly installments'; end if;
 if p_assignment_id is null then raise exception 'Plan assignment is required'; end if;
 if p_installment_count is null or p_installment_count not between 2 and 12 then
  raise exception 'Choose between 2 and 12 future monthly installments';
 end if;
 if p_first_due_date is null or p_first_due_date<v_today then raise exception 'First due date cannot be in the past'; end if;
 select * into v_assignment from private.plan_assignments where id=p_assignment_id for update;
 if not found or v_assignment.plan_code='free' then raise exception 'Paid plan assignment not found'; end if;
 if v_assignment.billing_cycle<>'monthly' then raise exception 'Monthly schedules can only be configured for monthly assignments'; end if;
 if exists(select 1 from private.plan_installments where assignment_id=v_assignment.id) then
  raise exception 'An installment schedule already exists for this assignment and cannot be replaced';
 end if;
 select coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0),min(r.received_at)
 into v_received,v_first_paid_at
 from private.plan_receipts r
 left join lateral(select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id)x on true
 where r.assignment_id=v_assignment.id;
 v_outstanding:=round(v_assignment.agreed_fee_pkr-v_received,2);
 if v_received<=0 then raise exception 'Record the first payment before configuring the remaining installments'; end if;
 if v_outstanding<=0 then raise exception 'There is no outstanding balance to schedule'; end if;
 if v_received>v_assignment.agreed_fee_pkr then raise exception 'Net received amount exceeds the agreed assignment fee'; end if;

 insert into private.plan_installments(assignment_id,installment_no,percentage,amount_pkr,due_date,status,paid_at)
 values(v_assignment.id,1,round(v_received/v_assignment.agreed_fee_pkr*100,2),v_received,
  coalesce((v_first_paid_at at time zone 'Asia/Karachi')::date,v_assignment.assigned_at::date),'paid',v_first_paid_at);

 v_each:=trunc(v_outstanding/p_installment_count,2);
 for v_i in 1..p_installment_count loop
  v_amount:=case when v_i=p_installment_count then v_outstanding-v_each*(p_installment_count-1) else v_each end;
  v_percentage:=round(v_amount/v_assignment.agreed_fee_pkr*100,2);
  insert into private.plan_installments(assignment_id,installment_no,percentage,amount_pkr,due_date,status)
  values(v_assignment.id,(v_i+1)::smallint,v_percentage,v_amount,
   (p_first_due_date+make_interval(months=>v_i-1))::date,'pending');
 end loop;
 perform private.sync_plan_installments_after_finance(v_assignment.id);
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'plan_payment.monthly_schedule_configured','plan_assignments',v_assignment.id::text,
  jsonb_build_object('billing_cycle','monthly','future_installment_count',p_installment_count,
   'initial_payment_pkr',v_received,'scheduled_balance_pkr',v_outstanding,'first_due_date',p_first_due_date,
   'last_due_date',(p_first_due_date+make_interval(months=>p_installment_count-1))::date));
 return jsonb_build_object('assignment_id',v_assignment.id,'initial_payment_pkr',v_received,
  'scheduled_balance_pkr',v_outstanding,'future_installment_count',p_installment_count,
  'first_due_date',p_first_due_date,'last_due_date',(p_first_due_date+make_interval(months=>p_installment_count-1))::date);
end; $$;
revoke all on function public.admin_configure_monthly_plan_installments(uuid,smallint,date) from public,anon;
grant execute on function public.admin_configure_monthly_plan_installments(uuid,smallint,date) to authenticated;

create or replace function private.sync_plan_installments_after_finance(p_assignment_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare
 v_received numeric(12,2); v_item record; v_cumulative numeric(12,2):=0;
 v_today date:=(now() at time zone 'Asia/Karachi')::date; v_cycle text;
begin
 if p_assignment_id is null then return; end if;
 select billing_cycle into v_cycle from private.plan_assignments where id=p_assignment_id;
 select coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0) into v_received
 from private.plan_receipts r
 left join lateral(select sum(a.delta_pkr) delta from private.plan_receipt_adjustments a where a.receipt_id=r.id)x on true
 where r.assignment_id=p_assignment_id;
 for v_item in select id,amount_pkr,due_date,status from private.plan_installments
  where assignment_id=p_assignment_id order by installment_no
 loop
  v_cumulative:=v_cumulative+v_item.amount_pkr;
  if v_received>=v_cumulative then
   update private.plan_installments set status='paid',paid_at=coalesce(paid_at,now())
   where id=v_item.id and (status<>'defaulted' or v_cycle='monthly');
  elsif v_item.status<>'defaulted' then
   update private.plan_installments set status=case when v_item.due_date<v_today then 'overdue' else 'pending' end,paid_at=null
   where id=v_item.id;
  end if;
 end loop;
end; $$;
revoke all on function private.sync_plan_installments_after_finance(uuid) from public,anon,authenticated,service_role;

create or replace function private.process_yearly_plan_installments()
returns void language plpgsql security definer set search_path=''
as $$
declare v_today date:=(now() at time zone 'Asia/Karachi')::date; v_row record;
 v_event_code text; v_event_date date; v_inserted uuid;
begin
 update private.plan_installments set status='overdue' where status='pending' and due_date<v_today;
 for v_row in
  select i.id,i.assignment_id,i.installment_no,i.due_date,i.amount_pkr,
   a.business_id,a.owner_id,a.business_name,a.plan_code,a.period_end
  from private.plan_installments i
  join private.plan_assignments a on a.id=i.assignment_id
  join public.businesses b on b.id=a.business_id
  where a.billing_cycle='yearly' and i.installment_no>1 and i.status in('pending','overdue')
   and b.plan_code=a.plan_code and b.plan_expires_at=a.period_end and b.plan_expires_at>now()
 loop
  v_event_code:=null; v_event_date:=v_today;
  if v_row.due_date-v_today=7 then v_event_code:='yearly_installment_'||v_row.installment_no||'_due_7d';
  elsif v_row.due_date=v_today then v_event_code:='yearly_installment_'||v_row.installment_no||'_due_today';
  elsif v_today>=v_row.due_date+10 then
   v_event_code:='yearly_installment_'||v_row.installment_no||'_grace_last_day'; v_event_date:=v_row.due_date+10;
  end if;
  if v_event_code is not null then
   v_inserted:=null;
   insert into private.plan_lifecycle_events(business_id,event_code,event_date)
   values(v_row.business_id,v_event_code,v_event_date)
   on conflict(business_id,event_code,event_date) do nothing returning id into v_inserted;
   if v_inserted is not null then
    insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
    select recipients.user_id,'general','Yearly plan installment '||v_row.installment_no||' reminder',
     'سالانہ پلان کی قسط کی یاد دہانی',
     case when v_event_code like '%due_7d' then 'Your 30% installment of Rs. '||to_char(v_row.amount_pkr,'FM999999990.00')||' is due in 7 days.'
      when v_event_code like '%due_today' then 'Your yearly plan installment of Rs. '||to_char(v_row.amount_pkr,'FM999999990.00')||' is due today. Please arrange payment.'
      else 'Today is the last day of the 10-day grace period for your unpaid yearly plan installment of Rs. '||to_char(v_row.amount_pkr,'FM999999990.00')||'.' end,
     'آپ کی سالانہ پلان کی قسط کی ادائیگی کی تاریخ قریب ہے۔ براہ کرم مقررہ وقت میں ادائیگی کریں۔',
     '/owner/plan',false,now()
    from (select v_row.owner_id user_id where v_row.owner_id is not null
     union select p.id from public.profiles p where p.role='super_admin' and p.is_active=true) recipients;
   end if;
  end if;
  if v_today>v_row.due_date+10 then
   v_inserted:=null;
   insert into private.plan_lifecycle_events(business_id,event_code,event_date)
   values(v_row.business_id,'yearly_installment_defaulted',v_today)
   on conflict(business_id,event_code,event_date) do nothing returning id into v_inserted;
   if v_inserted is not null then
    update public.businesses set plan_code='free',plan_expires_at=null,free_plan_started_at=now(),updated_at=now()
    where id=v_row.business_id and plan_code=v_row.plan_code and plan_expires_at=v_row.period_end;
    update private.plan_installments set status='defaulted'
    where assignment_id=v_row.assignment_id and status in('pending','overdue');
    insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
    select recipients.user_id,'general','Paid plan changed to Free after an unpaid installment',
     'قسط ادا نہ ہونے پر پلان فری میں تبدیل کر دیا گیا',
     'The 10-day grace period ended without verified payment. Your business remains published on Free entitlements and all saved data is preserved. Contact Admin for help.',
     'قسط کی رعایتی مدت ختم ہو گئی ہے۔ آپ کا کاروبار فری سہولیات کے ساتھ شائع رہے گا اور تمام ڈیٹا محفوظ ہے۔',
     '/owner/plan',false,now()
    from (select v_row.owner_id user_id where v_row.owner_id is not null
     union select p.id from public.profiles p where p.role='super_admin' and p.is_active=true) recipients;
   end if;
  end if;
 end loop;
end; $$;
revoke all on function private.process_yearly_plan_installments() from public,anon,authenticated,service_role;

create or replace function private.process_monthly_plan_installments()
returns void language plpgsql security definer set search_path=''
as $$
declare v_today date:=(now() at time zone 'Asia/Karachi')::date; v_row record;
 v_event_code text; v_event_date date; v_inserted uuid;
begin
 update private.plan_installments i set status='overdue'
 from private.plan_assignments a
 where a.id=i.assignment_id and a.billing_cycle='monthly' and i.installment_no>1
  and i.status='pending' and i.due_date<v_today;
 for v_row in
  select i.assignment_id,i.installment_no,i.due_date,i.amount_pkr,a.business_id,a.owner_id,a.business_name
  from private.plan_installments i join private.plan_assignments a on a.id=i.assignment_id
  where a.billing_cycle='monthly' and i.installment_no>1 and i.status in('pending','overdue')
   and a.business_id is not null
 loop
  v_event_code:=null; v_event_date:=v_row.due_date;
  if v_row.due_date-v_today=7 then
   v_event_code:='monthly_installment_'||v_row.assignment_id::text||'_'||v_row.installment_no||'_due_7d';
  elsif v_row.due_date=v_today then
   v_event_code:='monthly_installment_'||v_row.assignment_id::text||'_'||v_row.installment_no||'_due_today';
  elsif v_today=v_row.due_date+10 then
   v_event_code:='monthly_installment_'||v_row.assignment_id::text||'_'||v_row.installment_no||'_grace_last_day';
   v_event_date:=v_row.due_date+10;
  end if;
  if v_event_code is not null then
   v_inserted:=null;
   insert into private.plan_lifecycle_events(business_id,event_code,event_date)
   values(v_row.business_id,v_event_code,v_event_date)
   on conflict(business_id,event_code,event_date) do nothing returning id into v_inserted;
   if v_inserted is not null then
    insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
    select recipients.user_id,'general','Monthly plan installment reminder','ماہانہ پلان کی قسط کی یاد دہانی',
     case when v_event_code like '%due_7d' then 'Your monthly plan installment of Rs. '||to_char(v_row.amount_pkr,'FM999999990.00')||' is due in 7 days.'
      when v_event_code like '%due_today' then 'Your monthly plan installment of Rs. '||to_char(v_row.amount_pkr,'FM999999990.00')||' is due today.'
      else 'Today is the last day of the 10-day grace period for your unpaid monthly plan installment of Rs. '||to_char(v_row.amount_pkr,'FM999999990.00')||'.' end,
     'آپ کی ماہانہ قسط کی ادائیگی کی تاریخ قریب ہے۔ براہ کرم مقررہ وقت میں ادائیگی کریں۔',
     '/owner/payments',false,now()
    from (select v_row.owner_id user_id where v_row.owner_id is not null
     union select p.id from public.profiles p where p.role='super_admin' and p.is_active=true) recipients;
   end if;
  end if;
  if v_today>v_row.due_date+10 then
   v_inserted:=null;
   insert into private.plan_lifecycle_events(business_id,event_code,event_date)
   values(v_row.business_id,'monthly_installment_'||v_row.assignment_id::text||'_'||v_row.installment_no||'_defaulted',v_row.due_date+10)
   on conflict(business_id,event_code,event_date) do nothing returning id into v_inserted;
   if v_inserted is not null then
    update private.plan_installments set status='defaulted'
    where assignment_id=v_row.assignment_id and installment_no=v_row.installment_no and status in('pending','overdue');
    insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
    select recipients.user_id,'general','Monthly plan installment is overdue','ماہانہ پلان کی قسط واجب الادا ہے',
     'The 10-day grace period for a monthly plan installment of Rs. '||to_char(v_row.amount_pkr,'FM999999990.00')||' has ended. The outstanding amount remains in your payment history; contact Admin to arrange settlement.',
     'ماہانہ پلان کی قسط کی مہلت ختم ہو گئی ہے۔ بقایا رقم آپ کی ادائیگی کی ہسٹری میں محفوظ ہے۔',
     '/owner/payments',false,now()
    from (select v_row.owner_id user_id where v_row.owner_id is not null
     union select p.id from public.profiles p where p.role='super_admin' and p.is_active=true) recipients;
   end if;
  end if;
 end loop;
end; $$;
revoke all on function private.process_monthly_plan_installments() from public,anon,authenticated,service_role;

create or replace function public.owner_my_payment_history()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_owner uuid:=auth.uid(); v_result jsonb;
begin
 if v_owner is null or not exists(select 1 from public.profiles where id=v_owner and role='owner' and is_active)
 then raise exception 'Active Owner account required'; end if;
 select jsonb_build_object(
  'business_count',(select count(*) from public.businesses b where b.owner_id=v_owner),
  'paid_pkr',(select coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0) from private.plan_receipts r
   left join lateral(select sum(a.delta_pkr) delta from private.plan_receipt_adjustments a where a.receipt_id=r.id)x on true where r.owner_id=v_owner),
  'outstanding_pkr',(select coalesce(sum(a.agreed_fee_pkr-z.received),0) from private.plan_assignments a
   cross join lateral(select coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0) received from private.plan_receipts r
    left join lateral(select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id)x on true
    where r.assignment_id=a.id)z where a.owner_id=v_owner and a.plan_code in('basic','premium')),
  'active_paid_plans',(select count(*) from public.businesses b where b.owner_id=v_owner and b.plan_code in('basic','premium') and b.plan_expires_at>now()),
  'businesses',(select coalesce(jsonb_agg(jsonb_build_object('business_id',b.id,'business_name',b.name_en,'plan_code',b.plan_code,'plan_expires_at',b.plan_expires_at) order by b.name_en),'[]'::jsonb) from public.businesses b where b.owner_id=v_owner),
  'receipts',(select coalesce(jsonb_agg(to_jsonb(q) order by q.received_at desc),'[]'::jsonb) from(
   select r.id receipt_id,r.assignment_id,r.business_id,r.business_name,a.plan_code,a.period_start,a.period_end,
    r.amount_pkr original_amount_pkr,r.amount_pkr+coalesce(x.delta,0) amount_pkr,coalesce(x.delta,0) adjustment_total_pkr,
    r.payment_method,r.transaction_reference,r.received_at,r.recorded_at,r.receipt_source
   from private.plan_receipts r join private.plan_assignments a on a.id=r.assignment_id
   left join lateral(select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id)x on true
   where r.owner_id=v_owner)q),
  'plan_schedules',(select coalesce(jsonb_agg(jsonb_build_object(
   'assignment_id',a.id,'business_id',a.business_id,'business_name',a.business_name,'plan_code',a.plan_code,
   'billing_cycle',a.billing_cycle,'total_price_pkr',a.agreed_fee_pkr,'period_start',a.period_start,'period_end',a.period_end,
   'received_pkr',coalesce(z.received,0),'outstanding_pkr',greatest(0,a.agreed_fee_pkr-coalesce(z.received,0)),
   'installments',coalesce(s.items,'[]'::jsonb)) order by a.assigned_at desc),'[]'::jsonb)
   from private.plan_assignments a
   left join lateral(select coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0) received from private.plan_receipts r
    left join lateral(select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id)x on true
    where r.assignment_id=a.id)z on true
   left join lateral(select jsonb_agg(jsonb_build_object('installment_no',i.installment_no,'percentage',i.percentage,
    'amount_pkr',i.amount_pkr,'due_date',i.due_date,'status',i.status,'paid_at',i.paid_at) order by i.installment_no) items
    from private.plan_installments i where i.assignment_id=a.id)s on true
   where a.owner_id=v_owner and (a.billing_cycle='yearly' or exists(select 1 from private.plan_installments i where i.assignment_id=a.id))),
  'payment_correction_requests',(select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]'::jsonb) from(
   select id,receipt_id,requested_amount_pkr,reason,evidence_reference,status,admin_response,created_at,reviewed_at
   from private.owner_payment_correction_requests where owner_id=v_owner)q),
  'profile_change_requests',(select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]'::jsonb) from(
   select id,current_full_name,current_phone,requested_full_name,requested_phone,reason,status,admin_response,created_at,reviewed_at
   from private.owner_profile_change_requests where owner_id=v_owner)q)
 ) into v_result;
 return v_result;
end; $$;
revoke all on function public.owner_my_payment_history() from public,anon;
grant execute on function public.owner_my_payment_history() to authenticated;

do $$
declare v_job record;
begin
 for v_job in select jobid from cron.job
  where jobname in('hello-sadiqabad-yearly-installments','hello-sadiqabad-monthly-installments')
 loop perform cron.unschedule(v_job.jobid); end loop;
 perform cron.schedule('hello-sadiqabad-yearly-installments','5 21 * * *','select private.process_yearly_plan_installments();');
 perform cron.schedule('hello-sadiqabad-monthly-installments','10 21 * * *','select private.process_monthly_plan_installments();');
end; $$;

commit;
