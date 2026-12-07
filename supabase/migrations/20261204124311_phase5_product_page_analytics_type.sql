begin;
alter table public.site_analytics_events drop constraint site_analytics_events_page_type_check;
alter table public.site_analytics_events add constraint site_analytics_events_page_type_check
 check (page_type = any (array[
  'home','search','categories','category','area','business','product','offers','map',
  'emergency','government_helplines','local_authorities','authority_profiles','news','announcements','static'
 ]::text[]));

alter table public.site_analytics_events drop constraint site_analytics_events_entity_type_check;
alter table public.site_analytics_events add constraint site_analytics_events_entity_type_check
 check (entity_type is null or entity_type = any (array[
  'business','product','news','authority_profile','category','area'
 ]::text[]));

CREATE OR REPLACE FUNCTION public.admin_site_analytics_report(p_start timestamp with time zone, p_end timestamp with time zone, p_page_type text DEFAULT NULL::text, p_channel text DEFAULT NULL::text, p_device_class text DEFAULT NULL::text, p_entity_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  v_result jsonb;
begin
  if auth.uid() is null
     or (not private.is_super_admin() and not private.staff_has_permission('analytics.view')) then
    raise exception 'Insufficient permission' using errcode = '42501';
  end if;

  if p_start is null or p_end is null or p_end <= p_start
     or p_end - p_start > interval '90 days' then
    raise exception 'Invalid analytics date range (maximum 90 days)' using errcode = '22023';
  end if;

  if p_page_type is not null and p_page_type not in (
    'home','search','categories','category','area','business','product','offers','map',
    'emergency','government_helplines','local_authorities','authority_profiles',
    'news','announcements','static'
  ) then
    raise exception 'Invalid page type' using errcode = '22023';
  end if;

  if p_channel is not null and p_channel not in ('direct','search','social','referral','campaign','unknown') then
    raise exception 'Invalid channel' using errcode = '22023';
  end if;

  if p_device_class is not null and p_device_class not in ('mobile','tablet','desktop','unknown') then
    raise exception 'Invalid device class' using errcode = '22023';
  end if;

  with filtered_events as (
    select e.*
    from public.site_analytics_events e
    where e.created_at >= p_start and e.created_at < p_end
      and (p_page_type is null or e.page_type = p_page_type)
      and (p_channel is null or e.channel = p_channel)
      and (p_device_class is null or e.device_class = p_device_class)
      and (p_entity_id is null or e.entity_id = p_entity_id)
  ),
  filtered_sessions as (
    select s.*
    from public.site_analytics_sessions s
    where s.started_at < p_end and s.last_seen_at >= p_start
      and (p_page_type is null or exists (
        select 1 from filtered_events e where e.session_hash = s.session_hash and e.event_name = 'page_view'
      ))
      and (p_channel is null or s.channel = p_channel)
      and (p_device_class is null or s.device_class = p_device_class)
  ),
  daily as (
    select timezone('Asia/Karachi', e.created_at)::date as day,
      count(*) filter (where e.event_name = 'page_view') as page_views,
      count(*) filter (where e.event_name = 'cta_click') as cta_clicks,
      count(*) filter (where e.event_name = 'content_share') as content_shares,
      count(*) filter (where e.event_name = 'search_summary') as searches
    from filtered_events e
    group by 1
    order by 1
  ),
  pages as (
    select e.page_type, e.page_path,
      count(*) filter (where e.event_name = 'page_view') as views
    from filtered_events e
    where e.event_name = 'page_view'
    group by e.page_type, e.page_path
    order by views desc, e.page_path
    limit 20
  ),
  channels as (
    select e.channel, count(*) filter (where e.event_name = 'page_view') as page_views
    from filtered_events e
    group by e.channel
    order by page_views desc
  ),
  devices as (
    select coalesce(e.device_class, 'unknown') as device_class,
      count(*) filter (where e.event_name = 'page_view') as page_views
    from filtered_events e
    group by 1
    order by page_views desc
  ),
  engagement as (
    select e.event_name, count(*) as total
    from filtered_events e
    where e.event_name in ('cta_click','content_share','engagement')
    group by e.event_name
    order by e.event_name
  )
  select jsonb_build_object(
    'timezone', 'Asia/Karachi',
    'range', jsonb_build_object('start', p_start, 'end', p_end),
    'summary', jsonb_build_object(
      'page_views', (select count(*) from filtered_events where event_name = 'page_view'),
      'unique_visitors', (select count(distinct visitor_hash) from filtered_events where event_name = 'page_view' and visitor_hash is not null),
      'sessions', (select count(distinct session_hash) from filtered_events where event_name = 'page_view'),
      'avg_engagement_seconds', coalesce((select round(avg(active_seconds)::numeric, 1) from filtered_sessions), 0),
      'pages_per_session', coalesce(
        round(
          (select count(*)::numeric from filtered_events where event_name = 'page_view')
          / nullif((select count(distinct session_hash)::numeric from filtered_events where event_name = 'page_view'), 0), 2
        ), 0
      ),
      'returning_visitors', (
        select count(*) from (
          select visitor_hash from filtered_sessions
          group by visitor_hash having count(*) > 1
        ) returning_set
      )
    ),
    'daily', coalesce((select jsonb_agg(jsonb_build_object(
      'date', day, 'page_views', page_views, 'cta_clicks', cta_clicks,
      'content_shares', content_shares, 'searches', searches
    ) order by day) from daily), '[]'::jsonb),
    'top_pages', coalesce((select jsonb_agg(jsonb_build_object(
      'page_type', page_type, 'page_path', page_path, 'views', views
    ) order by views desc, page_path) from pages), '[]'::jsonb),
    'channels', coalesce((select jsonb_agg(jsonb_build_object(
      'channel', channel, 'page_views', page_views
    ) order by page_views desc) from channels), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object(
      'device_class', device_class, 'page_views', page_views
    ) order by page_views desc) from devices), '[]'::jsonb),
    'engagement', coalesce((select jsonb_agg(jsonb_build_object(
      'event_name', event_name, 'total', total
    ) order by event_name) from engagement), '[]'::jsonb),
    'search', jsonb_build_object(
      'searches', (select count(*) from filtered_events where event_name = 'search_summary'),
      'zero_result_searches', (select count(*) from filtered_events where event_name = 'search_summary' and results_count = 0)
    )
  ) into v_result;

  return v_result;
end;
$function$
;
commit;
