begin;
update public.plans
set features = jsonb_set(coalesce(features, '{}'::jsonb), '{whatsapp}', 'true'::jsonb, true),
    updated_at = now()
where code = 'free';
do $$
begin
  if not exists (select 1 from public.plans where code = 'free' and coalesce((features->>'whatsapp')::boolean, false) = true) then
    raise exception 'Free plan WhatsApp entitlement was not enabled';
  end if;
  if exists (select 1 from public.plans where code in ('basic','premium') and coalesce((features->>'whatsapp')::boolean, false) = false) then
    raise exception 'Existing paid-plan WhatsApp entitlement unexpectedly changed';
  end if;
end;
$$;
commit;
