create or replace function public.review_plan_upgrade_request(
 p_submission_id uuid, p_action text, p_admin_note text default null
) returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
 v_submission public.submissions%rowtype; v_payload jsonb; v_business public.businesses%rowtype;
 v_target_plan text; v_amount integer; v_expiry timestamptz;
begin
 if not private.staff_has_permission('moderation.review') then raise exception 'Permission denied'; end if;
 if p_action is null or p_action not in ('approve','reject') then raise exception 'Choose approve or reject'; end if;
 if p_admin_note is not null and char_length(p_admin_note)>1000 then raise exception 'Admin note is too long'; end if;
 select * into v_submission from public.submissions s where s.id=p_submission_id and s.type='plan_upgrade' for update;
 if not found or v_submission.status not in ('new','in_review') then raise exception 'Pending plan payment request not found'; end if;
 v_payload:=v_submission.payload; v_target_plan:=v_payload->>'requested_plan';
 v_amount:=case v_target_plan when 'basic' then 500 when 'premium' then 1200 else null end;
 if v_amount is null or coalesce((v_payload->>'monthly_amount_pkr')::integer,0)<>v_amount
    or v_payload->>'payment_status'<>'owner_reported_paid'
    or coalesce(v_payload->>'transaction_reference','')=''
    or coalesce((v_payload->>'owner_confirmed_paid')::boolean,false) is not true then
  raise exception 'Payment information is incomplete or does not match the selected plan'; end if;
 select * into v_business from public.businesses b where b.id=v_submission.business_id for update;
 if not found or v_business.owner_id is distinct from v_submission.submitted_by then raise exception 'Business ownership changed; request needs manual review'; end if;
 if p_action='approve' then
  if private.effective_plan(v_business.id)='premium' and v_target_plan='basic' then raise exception 'A Basic request cannot replace an active Premium plan'; end if;
  v_expiry:=greatest(now(),coalesce(v_business.plan_expires_at,now()))+interval '1 month';
  update public.businesses set plan_code=v_target_plan,plan_expires_at=v_expiry,updated_at=now() where id=v_business.id;
  v_payload:=v_payload||jsonb_build_object('payment_verified',true,'payment_verified_at',now(),
   'payment_verified_by',auth.uid(),'activated_at',now(),'plan_expires_at',v_expiry);
  perform set_config('app.plan_upgrade_review','true',true);
  update public.submissions set status='done',payload=v_payload,admin_note=nullif(btrim(p_admin_note),''),updated_at=now() where id=p_submission_id;
  insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
  values(v_submission.submitted_by,'general','Your '||upper(v_target_plan)||' plan is now active',
   'آپ کا '||case v_target_plan when 'basic' then 'بیسک' else 'پریمیم' end||' پلان فعال ہو گیا ہے',
   'Your payment has been verified. Your plan is active until '||to_char(v_expiry at time zone 'Asia/Karachi','DD Mon YYYY')||'.',
   'آپ کی ادائیگی کی تصدیق ہو گئی ہے۔ آپ کا پلان مقررہ تاریخ تک فعال ہے۔','/owner/plan',false,now());
 else
  v_payload:=v_payload||jsonb_build_object('payment_verified',false,'payment_rejected_at',now(),'payment_rejected_by',auth.uid());
  update public.submissions set status='rejected',payload=v_payload,
   admin_note=coalesce(nullif(btrim(p_admin_note),''),'Payment was not verified'),updated_at=now() where id=p_submission_id;
  insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
  values(v_submission.submitted_by,'general','Plan payment needs attention','پلان کی ادائیگی میں مسئلہ ہے',
   coalesce(nullif(btrim(p_admin_note),''),'Your payment could not be verified. Please contact Hello Sadiqabad support before submitting a new request.'),
   'آپ کی ادائیگی کی تصدیق نہیں ہو سکی۔ نئی درخواست بھیجنے سے پہلے ہیلپ ڈیسک سے رابطہ کریں۔','/owner/plan',false,now());
 end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'plan_upgrade.payment_'||p_action,'submissions',p_submission_id::text,
  jsonb_build_object('business_id',v_submission.business_id,'submitted_by',v_submission.submitted_by,
   'requested_plan',v_target_plan,'amount_pkr',v_amount,'payment_method',v_payload->>'payment_method',
   'transaction_reference',v_payload->>'transaction_reference',
   'plan_expires_at',case when p_action='approve' then v_expiry else null end));
 return jsonb_build_object('submission_id',p_submission_id,
  'status',case when p_action='approve' then 'done' else 'rejected' end,
  'business_id',v_submission.business_id,'plan_expires_at',case when p_action='approve' then v_expiry else null end);
end;
$function$;
revoke all on function public.review_plan_upgrade_request(uuid,text,text) from public;
grant execute on function public.review_plan_upgrade_request(uuid,text,text) to authenticated;
