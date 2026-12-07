-- Prevent cancellation after any shipment has been recorded.
do $migration$
declare v_definition text;
begin
 v_definition:=pg_get_functiondef('private.owner_update_store_order_fulfillment(uuid,text,text,text)'::regprocedure);
 if position('Partial dispatch cannot be cancelled' in v_definition)=0 then
  v_definition:=replace(v_definition,
   E'\n update private.store_orders set fulfillment_status=p_next_status,',
   E'\n if p_next_status=''cancelled'' and exists(select 1 from private.store_order_dispatches d where d.order_id=p_order_id) then\n  raise exception ''Partial dispatch cannot be cancelled; complete delivery or use the future return workflow'' using errcode=''42501'';\n end if;\n update private.store_orders set fulfillment_status=p_next_status,');
 end if;
 if position('Partial dispatch cannot be cancelled' in v_definition)=0 then raise exception 'Could not add dispatched-order cancellation guard'; end if;
 execute v_definition;
end
$migration$;