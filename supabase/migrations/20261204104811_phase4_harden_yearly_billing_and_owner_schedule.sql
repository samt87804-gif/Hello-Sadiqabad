-- Phase 4 hardening: keep one backward-compatible RPC, deny direct table access, and expose schedules through the existing Owner-only history RPC.
begin;
drop function if exists public.owner_plan_installment_schedule(uuid);
drop function if exists public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text);
CREATE OR REPLACE FUNCTION public.submit_plan_upgrade_request(p_business_id uuid, p_requested_plan text, p_payment_method text, p_transaction_reference text, p_owner_confirmed_paid boolean, p_note text DEFAULT NULL::text, p_billing_cycle text DEFAULT 'monthly'::text)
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
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='private' and tablename='plan_installments' and policyname='plan_installments_deny_direct_access') then
  create policy plan_installments_deny_direct_access on private.plan_installments for all using(false) with check(false);
 end if;
end $$;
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
    select i.id,i.assignment_id,i.installment_no,i.due_date,i.amount_pkr,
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
            when v_event_code like '%due_7d' then 'Your 30% installment of Rs. '||to_char(v_row.amount_pkr,'FM999999990.00')||' is due in 7 days.'
            when v_event_code like '%due_today' then 'Your yearly plan installment of Rs. '||to_char(v_row.amount_pkr,'FM999999990.00')||' is due today. Please arrange payment.'
            else 'Today is the last day of the 10-day grace period for your unpaid yearly plan installment of Rs. '||to_char(v_row.amount_pkr,'FM999999990.00')||'.'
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
CREATE OR REPLACE FUNCTION public.owner_my_payment_history()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner uuid:=auth.uid();
  v_result jsonb;
begin
  if v_owner is null or not exists(
    select 1 from public.profiles where id=v_owner and role='owner' and is_active
  ) then raise exception 'Active Owner account required'; end if;

  select jsonb_build_object(
    'business_count',(select count(*) from public.businesses b where b.owner_id=v_owner),
    'paid_pkr',(select coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0)
      from private.plan_receipts r
      left join lateral(select sum(a.delta_pkr) delta from private.plan_receipt_adjustments a where a.receipt_id=r.id)x on true
      where r.owner_id=v_owner),
    'outstanding_pkr',(select coalesce(sum(a.agreed_fee_pkr-z.received),0)
      from private.plan_assignments a
      cross join lateral(
        select coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0) received
        from private.plan_receipts r
        left join lateral(select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id)x on true
        where r.assignment_id=a.id
      ) z
      where a.owner_id=v_owner and a.plan_code in('basic','premium')),
    'active_paid_plans',(select count(*) from public.businesses b
      where b.owner_id=v_owner and b.plan_code in('basic','premium') and b.plan_expires_at>now()),
    'businesses',(select coalesce(jsonb_agg(jsonb_build_object(
      'business_id',b.id,'business_name',b.name_en,'plan_code',b.plan_code,'plan_expires_at',b.plan_expires_at
    ) order by b.name_en),'[]'::jsonb) from public.businesses b where b.owner_id=v_owner),
    'receipts',(select coalesce(jsonb_agg(to_jsonb(q) order by q.received_at desc),'[]'::jsonb) from(
      select r.id receipt_id,r.assignment_id,r.business_id,r.business_name,a.plan_code,a.period_start,a.period_end,
        r.amount_pkr original_amount_pkr,r.amount_pkr+coalesce(x.delta,0) amount_pkr,coalesce(x.delta,0) adjustment_total_pkr,
        r.payment_method,r.transaction_reference,r.received_at,r.recorded_at,r.receipt_source
      from private.plan_receipts r
      join private.plan_assignments a on a.id=r.assignment_id
      left join lateral(select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id)x on true
      where r.owner_id=v_owner
    ) q),
    'plan_schedules',(select coalesce(jsonb_agg(jsonb_build_object(
      'assignment_id',a.id,'business_id',a.business_id,'business_name',a.business_name,
      'plan_code',a.plan_code,'billing_cycle',a.billing_cycle,'total_price_pkr',a.agreed_fee_pkr,
      'period_start',a.period_start,'period_end',a.period_end,
      'received_pkr',coalesce(z.received,0),
      'outstanding_pkr',greatest(0,a.agreed_fee_pkr-coalesce(z.received,0)),
      'installments',coalesce(s.items,'[]'::jsonb)
    ) order by a.assigned_at desc),'[]'::jsonb)
    from private.plan_assignments a
    left join lateral(
      select coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0) received
      from private.plan_receipts r
      left join lateral(select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id)x on true
      where r.assignment_id=a.id
    ) z on true
    left join lateral(
      select jsonb_agg(jsonb_build_object(
        'installment_no',i.installment_no,'percentage',i.percentage,'amount_pkr',i.amount_pkr,
        'due_date',i.due_date,'status',i.status,'paid_at',i.paid_at
      ) order by i.installment_no) items
      from private.plan_installments i where i.assignment_id=a.id
    ) s on true
    where a.owner_id=v_owner and a.billing_cycle='yearly'
    ),
    'payment_correction_requests',(select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]'::jsonb) from(
      select id,receipt_id,requested_amount_pkr,reason,evidence_reference,status,admin_response,created_at,reviewed_at
      from private.owner_payment_correction_requests where owner_id=v_owner
    ) q),
    'profile_change_requests',(select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]'::jsonb) from(
      select id,current_full_name,current_phone,requested_full_name,requested_phone,reason,status,admin_response,created_at,reviewed_at
      from private.owner_profile_change_requests where owner_id=v_owner
    ) q)
  ) into v_result;

  return v_result;
end;
$function$
;
revoke all on function public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text,text) from public,anon;
grant execute on function public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text,text) to authenticated;
revoke all on function public.owner_my_payment_history() from public,anon;
grant execute on function public.owner_my_payment_history() to authenticated;
commit;
