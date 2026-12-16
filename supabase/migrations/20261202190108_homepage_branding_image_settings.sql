insert into public.site_settings (key, value, description, is_public)
values
  ('homepage_footer_banner_url', '""'::jsonb, 'Homepage bottom collaboration banner image URL', true),
  ('site_logo_url', '"/site-logo.png"'::jsonb, 'Website header brand logo image URL', true)
on conflict (key) do nothing;
