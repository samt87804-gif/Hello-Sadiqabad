-- New monthly pricing applies to new Admin assignments and Owner payment requests.
create or replace function public.admin_assign_business_plan(
 p_business_id uuid, p_plan_code text, p_agreed_fee_pkr numeric,
 p_received_now_pkr numeric, p_payment_method text default null,
 p_transaction_reference text default null, p_admin_note text default null
) returns jsonb
language plpgsql security definer set search_path to ''
as $function$
declare
 v_business public.businesses%rowtype;
 v_standard numeric(12,2); v_fee numeric(12,2); v_received numeric(12,2);
 v_waived numeric(12,2); v_start timestamptz; v_end timestamptz;
 v_assignment_id uuid; v_kind text; v_reference text;
begin
 if not private.is_super_admin() then raise exception 'Only Super Admin can assign business plans'; end if;
 if p_business_id is null or p_plan_code is null or p_plan_code not in ('free','basic','premium') then raise exception 'Choose a business and a valid plan'; end if;
 v_standard:=case p_plan_code when 'basic' then 500 when 'premium' then 1200 else 0 end;
 v_fee:=coalesce(p_agreed_fee_pkr,-1); v_received:=coalesce(p_received_now_pkr,-1); v_reference:=nullif(btrim(p_transaction_reference),'');
 if v_fee<0 or v_fee>v_standard then raise exception 'Agreed fee must be between Rs. 0 and the standard plan price'; end if;
 if v_received<0 or v_received>v_fee then raise exception 'Received amount cannot exceed the agreed fee'; end if;
 if p_plan_code='free' and (v_fee<>0 or v_received<>0) then raise exception 'Free plan must have zero fee and zero payment'; end if;
 if v_received>0 and (p_payment_method is null or p_payment_method not in ('jazzcash','easypaisa','ubl','bank_transfer','cash','other')) then raise exception 'Choose a valid payment method for the amount received'; end if;
 if v_fee<v_standard and nullif(btrim(p_admin_note),'') is null then raise exception 'A reason is required when the plan fee is discounted or waived'; end if;
 if p_admin_note is not null and char_length(p_admin_note)>1000 then raise exception 'Admin note is too long'; end if;
 if v_reference is not null and char_length(v_reference)>120 then raise exception 'Transaction reference is too long'; end if;
 if v_received>0 and p_payment_method in ('jazzcash','easypaisa','ubl','bank_transfer') and v_reference is null then raise exception 'Enter the transaction/reference number for this payment'; end if;
 select * into v_business from public.businesses b where b.id=p_business_id for update;
 if not found then raise exception 'Business not found'; end if;
 if p_plan_code='free' then v_start:=null; v_end:=null; v_kind:='free';
 else
  v_start:=greatest(now(),coalesce(v_business.plan_expires_at,now())); v_end:=v_start+interval '1 month';
  v_kind:=case when private.effective_plan(v_business.id)=p_plan_code and v_business.plan_expires_at>now() then 'renewal'
   when private.effective_plan(v_business.id)='free' then 'new' else 'change' end;
 end if;
 v_waived:=v_standard-v_fee;
 insert into private.plan_assignments(business_id,business_name,owner_id,plan_code,standard_price_pkr,agreed_fee_pkr,
 waived_amount_pkr,period_start,period_end,source,assignment_kind,assigned_by,internal_note)
 values(v_business.id,v_business.name_en,v_business.owner_id,p_plan_code,v_standard,v_fee,v_waived,
 v_start,v_end,'admin',v_kind,auth.uid(),nullif(btrim(p_admin_note),'')) returning id into v_assignment_id;
 update public.businesses set plan_code=p_plan_code,plan_expires_at=v_end,updated_at=now() where id=v_business.id;
 if v_received>0 then
  insert into private.plan_receipts(assignment_id,business_id,business_name,owner_id,amount_pkr,payment_method,
  transaction_reference,received_at,recorded_by,receipt_source,internal_note)
  values(v_assignment_id,v_business.id,v_business.name_en,v_business.owner_id,v_received,p_payment_method,
  v_reference,now(),auth.uid(),'direct_assignment',nullif(btrim(p_admin_note),''));
 end if;
 if v_business.owner_id is not null then
  insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
  values(v_business.owner_id,'general','Your '||upper(p_plan_code)||' plan has been assigned',
  'آپ کا '||case p_plan_code when 'free' then 'فری' when 'basic' then 'بیسک' else 'پریمیم' end||' پلان تبدیل کر دیا گیا ہے',
  case when p_plan_code='free' then 'Your business is now on the Free plan.'
   else 'Your plan is active until '||to_char(v_end at time zone 'Asia/Karachi','DD Mon YYYY')||'.' end,
  'آپ کے کاروبار کا پلان اپ ڈیٹ کر دیا گیا ہے۔','/owner/plan',false,now());
 end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'business.plan_assigned','businesses',v_business.id::text,
 jsonb_build_object('assignment_id',v_assignment_id,'previous_plan',v_business.plan_code,'plan_code',p_plan_code,
 'standard_price_pkr',v_standard,'agreed_fee_pkr',v_fee,'waived_amount_pkr',v_waived,
 'received_now_pkr',v_received,'outstanding_pkr',v_fee-v_received,'payment_method',p_payment_method,
 'transaction_reference',v_reference,'period_start',v_start,'period_end',v_end));
 return jsonb_build_object('assignment_id',v_assignment_id,'business_id',v_business.id,'plan_code',p_plan_code,
 'period_start',v_start,'period_end',v_end,'standard_price_pkr',v_standard,'agreed_fee_pkr',v_fee,
 'waived_amount_pkr',v_waived,'received_pkr',v_received,'outstanding_pkr',v_fee-v_received);
end;
$function$;

create or replace function public.submit_plan_upgrade_request(
 p_business_id uuid, p_requested_plan text, p_payment_method text,
 p_transaction_reference text, p_owner_confirmed_paid boolean, p_note text default null
) returns jsonb
language plpgsql security definer set search_path to ''
as $function$
declare
 v_owner uuid:=auth.uid(); v_business public.businesses%rowtype;
 v_current_plan text; v_amount integer; v_submission_id uuid;
begin
 if v_owner is null then raise exception 'Please sign in with your active Owner account'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner and p.role='owner' and p.is_active=true) then raise exception 'An active Owner account is required'; end if;
 if p_requested_plan is null or p_requested_plan not in ('basic','premium') then raise exception 'Choose Basic or Premium'; end if;
 if p_payment_method is null or p_payment_method not in ('jazzcash','easypaisa','ubl') then raise exception 'Choose a valid payment method'; end if;
 if p_transaction_reference is null or char_length(btrim(p_transaction_reference))<4 or char_length(btrim(p_transaction_reference))>120 then raise exception 'Enter the payment transaction/reference number'; end if;
 if p_owner_confirmed_paid is distinct from true then raise exception 'Confirm that you have paid before sending the request'; end if;
 if p_note is not null and char_length(p_note)>500 then raise exception 'Payment note is too long'; end if;
 select * into v_business from public.businesses b where b.id=p_business_id and b.owner_id=v_owner for update;
 if not found then raise exception 'This business is not linked to your Owner account'; end if;
 v_current_plan:=private.effective_plan(p_business_id);
 if v_current_plan='premium' and p_requested_plan='basic' then raise exception 'Your business already has Premium. Basic cannot replace Premium'; end if;
 if not public.check_rate_limit('plan-upgrade:owner:'||v_owner::text,3,86400) then raise exception 'Too many plan requests. Please try again tomorrow'; end if;
 if exists(select 1 from public.submissions s where s.business_id=p_business_id and s.type='plan_upgrade' and s.status in ('new','in_review')) then raise exception 'A plan payment request is already waiting for Admin review'; end if;
 v_amount:=case p_requested_plan when 'basic' then 500 when 'premium' then 1200 end;
 insert into public.submissions(type,business_id,payload,contact_name,contact_phone,submitted_by,status)
 values('plan_upgrade',p_business_id,jsonb_build_object('requested_plan',p_requested_plan,'monthly_amount_pkr',v_amount,
 'payment_method',p_payment_method,'transaction_reference',btrim(p_transaction_reference),
 'payment_status','owner_reported_paid','owner_confirmed_paid',true,'payment_verified',false,
 'note',nullif(btrim(p_note),'')),null,null,v_owner,'new') returning id into v_submission_id;
 return jsonb_build_object('submission_id',v_submission_id,'status','new','requested_plan',p_requested_plan,'monthly_amount_pkr',v_amount);
end;
$function$;

create or replace function private.record_verified_plan_upgrade_finance()
returns trigger language plpgsql security definer set search_path to ''
as $function$
declare
 v_plan text; v_amount numeric(12,2); v_expiry timestamptz; v_start timestamptz;
 v_assignment_id uuid; v_method text; v_reference text; v_business_name text;
begin
 if new.type<>'plan_upgrade' or new.status<>'done' or old.status='done'
    or coalesce((new.payload->>'payment_verified')::boolean,false) is not true then return new; end if;
 v_plan:=new.payload->>'requested_plan'; v_amount:=(new.payload->>'monthly_amount_pkr')::numeric;
 v_expiry:=(new.payload->>'plan_expires_at')::timestamptz; v_method:=new.payload->>'payment_method';
 v_reference:=nullif(btrim(new.payload->>'transaction_reference'),'');
 if v_plan not in ('basic','premium') or v_amount<>(case v_plan when 'basic' then 500 else 1200 end)
    or v_expiry is null or v_method not in ('jazzcash','easypaisa','ubl') or v_reference is null then
  raise exception 'Verified Owner plan payment is missing valid financial details'; end if;
 v_start:=v_expiry-interval '1 month';
 select b.name_en into v_business_name from public.businesses b where b.id=new.business_id;
 if v_business_name is null then raise exception 'Business not found while recording verified plan payment'; end if;
 insert into private.plan_assignments(business_id,business_name,owner_id,plan_code,standard_price_pkr,agreed_fee_pkr,
 waived_amount_pkr,period_start,period_end,source,assignment_kind,source_submission_id,assigned_by,assigned_at,internal_note)
 values(new.business_id,v_business_name,new.submitted_by,v_plan,v_amount,v_amount,0,v_start,v_expiry,'owner_request',
 case when v_start>now() then 'renewal' else 'new' end,new.id,(new.payload->>'payment_verified_by')::uuid,
 coalesce((new.payload->>'payment_verified_at')::timestamptz,now()),nullif(new.admin_note,''))
 on conflict(source_submission_id) do nothing returning id into v_assignment_id;
 if v_assignment_id is null then select a.id into v_assignment_id from private.plan_assignments a where a.source_submission_id=new.id; end if;
 insert into private.plan_receipts(assignment_id,business_id,business_name,owner_id,amount_pkr,payment_method,
 transaction_reference,received_at,recorded_by,receipt_source,source_submission_id,internal_note)
 values(v_assignment_id,new.business_id,v_business_name,new.submitted_by,v_amount,v_method,v_reference,
 coalesce((new.payload->>'payment_verified_at')::timestamptz,now()),(new.payload->>'payment_verified_by')::uuid,
 'owner_request',new.id,'Owner-submitted payment verified by Admin') on conflict(source_submission_id) do nothing;
 return new;
end;
$function$;

revoke all on function public.admin_assign_business_plan(uuid,text,numeric,numeric,text,text,text) from public;
grant execute on function public.admin_assign_business_plan(uuid,text,numeric,numeric,text,text,text) to authenticated;
revoke all on function public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text) from public;
grant execute on function public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text) to authenticated;
