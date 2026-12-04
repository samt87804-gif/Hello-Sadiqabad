-- Phase 4: require the first monthly installment due date to be strictly in the future.
begin;
create or replace function private.configure_monthly_plan_installments(p_assignment_id uuid, p_installment_count smallint, p_first_due_date date)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_assignment private.plan_assignments%rowtype;
  v_received numeric(12,2);
  v_outstanding numeric(12,2);
  v_each numeric(12,2);
  v_amount numeric(12,2);
  v_percentage numeric(7,2);
  v_first_paid_at timestamptz;
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_i integer;
begin
  if not private.is_super_admin() then raise exception 'Only Super Admin can configure monthly installments'; end if;
  if p_assignment_id is null then raise exception 'Plan assignment is required'; end if;
  if p_installment_count is null or p_installment_count not between 2 and 12 then
    raise exception 'Choose between 2 and 12 future monthly installments';
  end if;
  if p_first_due_date is null or p_first_due_date <= v_today then
    raise exception 'First due date must be a future date';
  end if;

  select * into v_assignment from private.plan_assignments where id=p_assignment_id for update;
  if not found or v_assignment.plan_code='free' then raise exception 'Paid plan assignment not found'; end if;
  if v_assignment.billing_cycle <> 'monthly' then raise exception 'Monthly schedules can only be configured for monthly assignments'; end if;
  if exists(select 1 from private.plan_installments where assignment_id=v_assignment.id) then
    raise exception 'An installment schedule already exists for this assignment and cannot be replaced';
  end if;

  select coalesce(sum(r.amount_pkr+coalesce(x.delta,0)),0), min(r.received_at)
    into v_received,v_first_paid_at
  from private.plan_receipts r
  left join lateral (select sum(ad.delta_pkr) delta from private.plan_receipt_adjustments ad where ad.receipt_id=r.id) x on true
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
end;
$function$;
revoke all on function private.configure_monthly_plan_installments(uuid,smallint,date) from public,anon,authenticated,service_role;
commit;
