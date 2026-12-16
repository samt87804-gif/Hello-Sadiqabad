create table public.r2_media_capabilities (
 id uuid primary key default gen_random_uuid(),
 token_hash text not null unique check(token_hash~'^[0-9a-f]{64}$'),
 operation text not null check(operation in('upload','read_private','inspect_private','copy_private_public','delete_private','delete_public')),
 bucket_scope text not null check(bucket_scope in('public','private')),
 object_key text not null check(char_length(object_key) between 1 and 512 and left(object_key,1)<>'/' and position('//' in object_key)=0 and position(chr(92) in object_key)=0 and position('..' in object_key)=0 and position('?' in object_key)=0 and position('#' in object_key)=0 and object_key~'^[A-Za-z0-9._/-]+$'),
 content_type text check(content_type is null or content_type in('image/jpeg','image/png','image/webp')),
 expected_size_bytes bigint check(expected_size_bytes is null or expected_size_bytes between 1 and 10485760),
 metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object'),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default(now()+interval '5 minutes'),
 consumed_at timestamptz,
 constraint r2_media_capabilities_expiry_window check(expires_at>created_at and expires_at<=created_at+interval '10 minutes')
);
alter table public.r2_media_capabilities enable row level security;
revoke all on table public.r2_media_capabilities from public,anon,authenticated;
grant select,insert,update,delete on table public.r2_media_capabilities to service_role;
create index r2_media_capabilities_pending_expiry_idx on public.r2_media_capabilities(expires_at) where consumed_at is null;
comment on table public.r2_media_capabilities is 'Short-lived, single-use R2 operation capabilities. Direct client table access is revoked; Edge Functions issue tokens and the Pages media API consumes them.';
create or replace function public.consume_r2_media_capability(p_token text)
returns table(operation text,bucket_scope text,object_key text,content_type text,expected_size_bytes bigint,metadata jsonb)
language plpgsql security definer set search_path=''
as $function$
declare v_capability public.r2_media_capabilities%rowtype;v_hash text;
begin
 if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then return;end if;
 v_hash:=pg_catalog.encode(extensions.digest(pg_catalog.convert_to(p_token,'UTF8'),'sha256'),'hex');
 update public.r2_media_capabilities c set consumed_at=pg_catalog.now() where c.token_hash=v_hash and c.consumed_at is null and c.expires_at>pg_catalog.now() returning c.* into v_capability;
 if not found then return;end if;
 return query select v_capability.operation,v_capability.bucket_scope,v_capability.object_key,v_capability.content_type,v_capability.expected_size_bytes,v_capability.metadata;
end;
$function$;
revoke all on function public.consume_r2_media_capability(text) from public,anon,authenticated;
grant execute on function public.consume_r2_media_capability(text) to anon,authenticated;
comment on function public.consume_r2_media_capability(text) is 'Consumes one unexpired random R2 capability and returns only scoped metadata. Public execution is safe because the token is unguessable, short-lived and single-use.';
