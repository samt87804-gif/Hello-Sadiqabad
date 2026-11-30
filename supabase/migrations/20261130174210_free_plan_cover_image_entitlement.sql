-- Free plan includes one business cover image. Gallery remains a paid-plan entitlement.
begin;

do $$
begin
  if not exists (select 1 from public.plans where code = 'free') then
    raise exception 'The Free plan row is missing; cover entitlement was not changed';
  end if;
end;
$$;

update public.plans
set features = jsonb_set(coalesce(features, '{}'::jsonb), '{cover}', 'true'::jsonb, true),
    updated_at = now()
where code = 'free';

commit;
