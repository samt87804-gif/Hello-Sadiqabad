create index if not exists r2_media_capabilities_created_by_idx
  on public.r2_media_capabilities (created_by);

drop function public.consume_r2_media_capability(text);
