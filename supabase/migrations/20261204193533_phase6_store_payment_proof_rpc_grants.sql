-- Grant the service role the private helper execution needed by the invoker wrappers.
begin;
grant execute on function private.begin_guest_store_payment_proof(uuid,uuid,text,text,integer) to service_role;
grant execute on function private.get_guest_store_payment_proof_target(uuid,uuid,text) to service_role;
grant execute on function private.confirm_guest_store_payment_proof(uuid,uuid,text,integer) to service_role;
grant execute on function private.service_role_get_owner_store_payment_proof(uuid,uuid) to service_role;
grant execute on function private.owner_review_store_payment_proof(uuid,uuid,text,text) to service_role;
commit;
