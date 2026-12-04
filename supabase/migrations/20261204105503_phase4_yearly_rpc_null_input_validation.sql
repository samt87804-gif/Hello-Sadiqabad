-- Phase 4 input validation: reject missing plan/payment choices at the database boundary.
begin;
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
  if p_action is null or p_action not in ('approve','reject') then raise exception 'Choose approve or reject'; end if;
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
  if v_target_plan is null or v_target_plan not in ('basic','premium') or v_cycle not in ('monthly','yearly') then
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
  if p_requested_plan is null or p_requested_plan not in ('basic','premium') then raise exception 'Choose Basic or Premium'; end if;
  if v_cycle not in ('monthly','yearly') then raise exception 'Choose a valid billing cycle'; end if;
  if p_payment_method is null or p_payment_method not in ('jazzcash','easypaisa','ubl') then raise exception 'Choose a valid payment method'; end if;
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
revoke all on function public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text,text) from public,anon;
grant execute on function public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text,text) to authenticated;
revoke all on function public.review_plan_upgrade_request(uuid,text,text) from public,anon;
grant execute on function public.review_plan_upgrade_request(uuid,text,text) to authenticated;
commit;
