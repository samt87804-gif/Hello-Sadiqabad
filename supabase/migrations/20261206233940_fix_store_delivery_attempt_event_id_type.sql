begin;
do $fix$
declare v_definition text;
begin
 v_definition:=pg_get_functiondef('private.owner_record_store_delivery_attempt_failure(uuid,text,text)'::regprocedure);
 v_definition:=replace(v_definition,'v_event_id bigint;','v_event_id uuid;');
 if v_definition not like '%v_event_id uuid;%' then raise exception 'Could not safely correct delivery event identifier type'; end if;
 execute v_definition;
end
$fix$;
commit;
