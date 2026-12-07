-- Phase 4 security hardening: consolidate monthly schedule configuration into
-- the existing Super Admin Finance receipt RPC, avoiding a new exposed
-- SECURITY DEFINER endpoint.
begin;

do $$
declare v_definition text;
begin
 select pg_get_functiondef('public.admin_configure_monthly_plan_installments(uuid,smallint,date)'::regprocedure)
 into v_definition;
 v_definition:=replace(
  v_definition,
  'FUNCTION public.admin_configure_monthly_plan_installments(',
  'FUNCTION private.configure_monthly_plan_installments('
 );
 execute v_definition;
end;
$$;

revoke all on function private.configure_monthly_plan_installments(uuid,smallint,date)
 from public,anon,authenticated,service_role;
drop function public.admin_configure_monthly_plan_installments(uuid,smallint,date);

drop function public.admin_record_plan_installment(uuid,numeric,text,text,text);
create function public.admin_record_plan_installment(
 p_assignment_id uuid,
 p_amount_pkr numeric default null,
 p_payment_method text default null,
 p_transaction_reference text default null,
 p_admin_note text default null,
 p_installment_count smallint default null,
 p_first_due_date date default null
) returns jsonb
language plpgsql security definer set search_path=''
as $$
declare
 v_assignment private.plan_assignments%rowtype;
 v_received numeric(12,2);
 v_amount numeric(12,2);
 v_reference text;
 v_outstanding numeric(12,2);
 v_receipt_id uuid;
begin
 if not private.is_super_admin() then raise exception 'Only Super Admin can record instalments'; end if;

 if p_installment_count is not null or p_first_due_date is not null then
  if p_amount_pkr is not null or p_payment_method is not null
     or p_transaction_reference is not null or p_admin_note is not null then
   raise exception 'Schedule configuration cannot include receipt fields';
  end if;
  return private.configure_monthly_plan_installments(
   p_assignment_id,p_installment_count,p_first_due_date
  );
 end if;

 v_amount:=coalesce(p_amount_pkr,0);
 v_reference:=nullif(btrim(p_transaction_reference),'');
 if p_assignment_id is null or v_amount<=0 then raise exception 'Enter a valid instalment amount'; end if;
 if p_payment_method not in('jazzcash','easypaisa','ubl','bank_transfer','cash','other') then
  raise exception 'Choose a valid payment method';
 end if;
 if p_admin_note is not null and char_length(p_admin_note)>1000 then raise exception 'Admin note is too long'; end if;
 if v_reference is not null and char_length(v_reference)>120 then raise exception 'Reference is too long'; end if;
 if p_payment_method in('jazzcash','easypaisa','ubl','bank_transfer') and v_reference is null then
  raise exception 'Enter the transaction/reference number';
 end if;

 select * into v_assignment from private.plan_assignments where id=p_assignment_id for update;
 if not found or v_assignment.plan_code='free' then raise exception 'Paid plan assignment not found'; end if;
 select coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0) into v_received
 from private.plan_receipts r
 left join lateral(select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id)x on true
 where r.assignment_id=v_assignment.id;
 v_outstanding:=v_assignment.agreed_fee_pkr-v_received;
 if v_amount>v_outstanding then raise exception 'Instalment exceeds outstanding balance: Rs. %',v_outstanding; end if;

 insert into private.plan_receipts(
  assignment_id,business_id,business_name,owner_id,amount_pkr,payment_method,
  transaction_reference,received_at,recorded_by,receipt_source,internal_note
 ) values(
  v_assignment.id,v_assignment.business_id,v_assignment.business_name,v_assignment.owner_id,
  v_amount,p_payment_method,v_reference,now(),auth.uid(),'installment',nullif(btrim(p_admin_note),'')
 ) returning id into v_receipt_id;

 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'plan_payment.installment_recorded','plan_assignments',v_assignment.id::text,
  jsonb_build_object('receipt_id',v_receipt_id,'business_id',v_assignment.business_id,
   'amount_pkr',v_amount,'payment_method',p_payment_method,'transaction_reference',v_reference,
   'outstanding_before_pkr',v_outstanding,'outstanding_after_pkr',v_outstanding-v_amount));
 return jsonb_build_object('receipt_id',v_receipt_id,'assignment_id',v_assignment.id,
  'received_pkr',v_received+v_amount,'outstanding_pkr',v_outstanding-v_amount);
end;
$$;

revoke all on function public.admin_record_plan_installment(uuid,numeric,text,text,text,smallint,date)
 from public,anon;
grant execute on function public.admin_record_plan_installment(uuid,numeric,text,text,text,smallint,date)
 to authenticated;

commit;
