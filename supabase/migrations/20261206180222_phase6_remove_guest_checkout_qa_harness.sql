begin;

drop function if exists public.phase6_qa_create_guest_store_order(uuid,text,text);
drop function if exists private.phase6_qa_create_guest_store_order(uuid,text,text);

commit;
