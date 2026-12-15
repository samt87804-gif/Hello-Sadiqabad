-- Disable Owner-facing order creation and management while preserving private history.
-- Read-only Owner order queries remain available for the historical archive.
-- Rollback: restore EXECUTE to authenticated for each signature below.
-- GRANT EXECUTE ON FUNCTION public.owner_create_manual_store_order(uuid, uuid, text, text, jsonb, text, uuid, numeric) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_create_store_order(uuid, uuid, jsonb, text, uuid, numeric, boolean) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_duplicate_store_order(uuid) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_update_store_order(uuid, uuid, text, text, text, uuid, numeric, jsonb) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_update_store_order_fulfillment(uuid, text) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_update_store_order_fulfillment(uuid, text, text) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_update_store_order_fulfillment(uuid, text, text, text) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_bulk_update_store_order_fulfillment(uuid, uuid[], text, text, uuid) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_mark_store_order_cash_received(uuid) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_review_store_payment_proof(uuid, uuid, text, text) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_record_store_order_dispatch(uuid, jsonb, text) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_add_store_order_internal_note(uuid, text) TO authenticated;
-- GRANT EXECUTE ON FUNCTION public.owner_archive_store_order(uuid) TO authenticated;
begin;
revoke execute on function public.owner_create_manual_store_order(uuid, uuid, text, text, jsonb, text, uuid, numeric) from authenticated;
revoke execute on function public.owner_create_store_order(uuid, uuid, jsonb, text, uuid, numeric, boolean) from authenticated;
revoke execute on function public.owner_duplicate_store_order(uuid) from authenticated;
revoke execute on function public.owner_update_store_order(uuid, uuid, text, text, text, uuid, numeric, jsonb) from authenticated;
revoke execute on function public.owner_update_store_order_fulfillment(uuid, text) from authenticated;
revoke execute on function public.owner_update_store_order_fulfillment(uuid, text, text) from authenticated;
revoke execute on function public.owner_update_store_order_fulfillment(uuid, text, text, text) from authenticated;
revoke execute on function public.owner_bulk_update_store_order_fulfillment(uuid, uuid[], text, text, uuid) from authenticated;
revoke execute on function public.owner_mark_store_order_cash_received(uuid) from authenticated;
revoke execute on function public.owner_review_store_payment_proof(uuid, uuid, text, text) from authenticated;
revoke execute on function public.owner_record_store_order_dispatch(uuid, jsonb, text) from authenticated;
revoke execute on function public.owner_add_store_order_internal_note(uuid, text) from authenticated;
revoke execute on function public.owner_archive_store_order(uuid) from authenticated;
commit;
