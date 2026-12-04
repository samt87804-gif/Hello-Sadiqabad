create table public.owner_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

alter table public.owner_presence enable row level security;

create policy owner_presence_deny_all
  on public.owner_presence
  for all
  to anon, authenticated
  using (false)
  with check (false);

revoke all on table public.owner_presence from public, anon, authenticated;
grant all on table public.owner_presence to service_role;

comment on table public.owner_presence is
  'Private operational heartbeat state for authenticated Owner online/offline status. Never expose to public clients.';
comment on column public.owner_presence.last_seen_at is
  'Server-generated UTC timestamp of the most recent authenticated Owner heartbeat.';
