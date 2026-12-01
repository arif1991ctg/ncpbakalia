-- =============================================================================
-- National Citizen Party (NCP) - Bakalia Thana Committee, Chattogram Metropolitan
-- Supabase PostgreSQL Schema, RBAC Policies, Storage Bucket & Analytics RPCs
-- =============================================================================

-- Enable required extensions
create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. UTILITY FUNCTIONS (updated_at trigger)
-- =============================================================================
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- =============================================================================
-- 2. ADMIN PROFILES & ROLE-BASED ACCESS CONTROL (RBAC)
-- =============================================================================
create table if not exists public.admin_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null default 'editor' check (role in ('super_admin', 'admin', 'editor')),
  designation text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_admin_profiles_updated_at on public.admin_profiles;
create trigger trg_admin_profiles_updated_at
  before update on public.admin_profiles
  for each row execute function public.handle_updated_at();

-- Helper function: check if current authenticated user is an active admin/editor
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_profiles
    where id = auth.uid()
      and is_active = true
      and role in ('super_admin', 'admin', 'editor')
  );
$$;

-- Helper function: check if current authenticated user has one of allowed roles
create or replace function public.has_admin_role(allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_profiles
    where id = auth.uid()
      and is_active = true
      and role = any(allowed_roles)
  );
$$;

-- =============================================================================
-- 3. SITE SETTINGS (Organization Info, About, Committee Intro, Contact, Socials)
-- =============================================================================
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  organization_name_bn text not null default 'জাতীয় নাগরিক পার্টি (এনসিপি)',
  organization_name_en text not null default 'National Citizen Party (NCP)',
  committee_name_bn text not null default 'বাকলিয়া থানা কমিটি',
  committee_name_en text not null default 'Bakalia Thana Committee',
  location_bn text not null default 'চট্টগ্রাম মহানগর, বাংলাদেশ',
  location_en text not null default 'Chattogram Metropolitan, Bangladesh',
  email text not null default 'ncpbak@gmail.com',
  website text not null default 'ncp-bakalia.com',
  phone text,
  office_address_bn text,
  office_hours_bn text,
  facebook_url text,
  youtube_url text,
  twitter_url text,
  instagram_url text,
  about_title_bn text,
  about_subtitle_bn text,
  about_content_bn text,
  mission_bn text,
  vision_bn text,
  core_values jsonb not null default '[]'::jsonb,
  committee_intro_title_bn text,
  committee_intro_content_bn text,
  committee_units jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default timezone('utc', now()),
  updated_by uuid references public.admin_profiles(id) on delete set null
);

drop trigger if exists trg_site_settings_updated_at on public.site_settings;
create trigger trg_site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.handle_updated_at();

-- =============================================================================
-- 4. HOMEPAGE HERO BANNER SETTINGS
-- =============================================================================
create table if not exists public.hero_settings (
  id uuid primary key default gen_random_uuid(),
  badge_text text,
  title text not null,
  subtitle text,
  description text,
  background_image_url text,
  overlay_opacity numeric(3,2) not null default 0.78 check (overlay_opacity >= 0.2 and overlay_opacity <= 0.95),
  cta_about_label text not null default 'আমাদের সম্পর্কে',
  cta_news_label text not null default 'সর্বশেষ সংবাদ',
  cta_contact_label text not null default 'যোগাযোগ করুন',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  updated_by uuid references public.admin_profiles(id) on delete set null
);

drop trigger if exists trg_hero_settings_updated_at on public.hero_settings;
create trigger trg_hero_settings_updated_at
  before update on public.hero_settings
  for each row execute function public.handle_updated_at();

-- =============================================================================
-- 5. SLIDING ANNOUNCEMENT BAR (LEFT-TO-RIGHT TICKER)
-- =============================================================================
create table if not exists public.ticker_messages (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  tag text not null default 'ঘোষণা',
  link_url text,
  is_active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_ticker_messages_updated_at on public.ticker_messages;
create trigger trg_ticker_messages_updated_at
  before update on public.ticker_messages
  for each row execute function public.handle_updated_at();

create index if not exists idx_ticker_active_order
  on public.ticker_messages (is_active, display_order asc);

-- =============================================================================
-- 6. POLITICAL NEWS & UPDATES
-- =============================================================================
create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  excerpt text not null,
  content text not null,
  category text not null check (
    category in (
      'জাতীয় রাজনীতি',
      'এনসিপি সংবাদ',
      'চট্টগ্রাম সংবাদ',
      'বাকলিয়া সংবাদ',
      'সাংগঠনিক কার্যক্রম'
    )
  ),
  thumbnail_url text,
  is_featured boolean not null default false,
  is_published boolean not null default false,
  published_at timestamptz default timezone('utc', now()),
  author_name text not null default 'এনসিপি মিডিয়া সেল',
  author_id uuid references public.admin_profiles(id) on delete set null,
  views_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_news_articles_updated_at on public.news_articles;
create trigger trg_news_articles_updated_at
  before update on public.news_articles
  for each row execute function public.handle_updated_at();

create index if not exists idx_news_published_date
  on public.news_articles (is_published, published_at desc);
create index if not exists idx_news_category
  on public.news_articles (category);
create index if not exists idx_news_featured
  on public.news_articles (is_featured, is_published);

-- =============================================================================
-- 7. COMMITTEE MEMBERS & LEADERS
-- =============================================================================
create table if not exists public.committee_members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  designation text not null,
  designation_group text not null default 'কার্যনির্বাহী কমিটি',
  unit_name text,
  photo_url text,
  bio text,
  phone text,
  email text,
  facebook_url text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_committee_members_updated_at on public.committee_members;
create trigger trg_committee_members_updated_at
  before update on public.committee_members
  for each row execute function public.handle_updated_at();

create index if not exists idx_members_active_order
  on public.committee_members (is_active, display_order asc);

-- =============================================================================
-- 8. NOTICE BOARD
-- =============================================================================
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  notice_number text,
  title text not null,
  summary text,
  content text not null,
  category text not null default 'সাংগঠনিক নোটিশ',
  priority text not null default 'normal' check (priority in ('normal', 'important', 'urgent')),
  attachment_url text,
  published_at timestamptz not null default timezone('utc', now()),
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_notices_updated_at on public.notices;
create trigger trg_notices_updated_at
  before update on public.notices
  for each row execute function public.handle_updated_at();

create index if not exists idx_notices_published_date
  on public.notices (is_published, published_at desc);

-- =============================================================================
-- 9. PROGRAMS & EVENTS (কর্মসূচি)
-- =============================================================================
create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  program_date timestamptz not null,
  time_label text,
  venue text not null,
  category text not null default 'সাংগঠনিক কর্মসূচি',
  status text not null default 'upcoming' check (status in ('upcoming', 'ongoing', 'completed')),
  image_url text,
  organizer text default 'এনসিপি বাকলিয়া থানা কমিটি',
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_programs_updated_at on public.programs;
create trigger trg_programs_updated_at
  before update on public.programs
  for each row execute function public.handle_updated_at();

create index if not exists idx_programs_published_date
  on public.programs (is_published, program_date desc);

-- =============================================================================
-- 10. PHOTO GALLERY
-- =============================================================================
create table if not exists public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  caption text,
  category text not null default 'সাংগঠনিক কার্যক্রম',
  image_url text not null,
  event_date date,
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_gallery_published_order
  on public.gallery_images (is_published, display_order asc, created_at desc);

-- =============================================================================
-- 11. CONTACT MESSAGES
-- =============================================================================
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  subject text not null,
  message text not null,
  status text not null default 'unread' check (status in ('unread', 'read', 'replied')),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_contact_messages_created
  on public.contact_messages (created_at desc);

-- =============================================================================
-- 12. ANALYTICS EVENTS & VIEW COUNTER RPC
-- =============================================================================
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  page_path text not null,
  page_title text,
  news_id uuid references public.news_articles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_analytics_created_at
  on public.analytics_events (created_at desc);
create index if not exists idx_analytics_page_path
  on public.analytics_events (page_path);

-- RPC: safely increment news view count without granting public UPDATE on news_articles
create or replace function public.increment_news_views(article_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.news_articles
  set views_count = views_count + 1
  where id = article_id
    and is_published = true;
end;
$$;

-- =============================================================================
-- 13. ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
alter table public.admin_profiles enable row level security;
alter table public.site_settings enable row level security;
alter table public.hero_settings enable row level security;
alter table public.ticker_messages enable row level security;
alter table public.news_articles enable row level security;
alter table public.committee_members enable row level security;
alter table public.notices enable row level security;
alter table public.programs enable row level security;
alter table public.gallery_images enable row level security;
alter table public.contact_messages enable row level security;
alter table public.analytics_events enable row level security;

-- admin_profiles policies
drop policy if exists "Admins can view own profile" on public.admin_profiles;
create policy "Admins can view own profile"
  on public.admin_profiles for select
  using (auth.uid() = id or public.has_admin_role(array['super_admin', 'admin']));

drop policy if exists "Super admins can manage profiles" on public.admin_profiles;
create policy "Super admins can manage profiles"
  on public.admin_profiles for all
  using (public.has_admin_role(array['super_admin']))
  with check (public.has_admin_role(array['super_admin']));

-- site_settings policies (Public read, Admin/SuperAdmin write)
drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
  on public.site_settings for select
  using (true);

drop policy if exists "Admins can manage site settings" on public.site_settings;
create policy "Admins can manage site settings"
  on public.site_settings for all
  using (public.has_admin_role(array['super_admin', 'admin']))
  with check (public.has_admin_role(array['super_admin', 'admin']));

-- hero_settings policies (Public read active, Admin/SuperAdmin write)
drop policy if exists "Public can read active hero" on public.hero_settings;
create policy "Public can read active hero"
  on public.hero_settings for select
  using (is_active = true or public.is_active_admin());

drop policy if exists "Admins can manage hero" on public.hero_settings;
create policy "Admins can manage hero"
  on public.hero_settings for all
  using (public.has_admin_role(array['super_admin', 'admin']))
  with check (public.has_admin_role(array['super_admin', 'admin']));

-- ticker_messages policies
drop policy if exists "Public can read active ticker" on public.ticker_messages;
create policy "Public can read active ticker"
  on public.ticker_messages for select
  using (is_active = true or public.is_active_admin());

drop policy if exists "Active admins can manage ticker" on public.ticker_messages;
create policy "Active admins can manage ticker"
  on public.ticker_messages for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

-- news_articles policies
drop policy if exists "Public can read published news" on public.news_articles;
create policy "Public can read published news"
  on public.news_articles for select
  using (is_published = true or public.is_active_admin());

drop policy if exists "Active admins can manage news" on public.news_articles;
create policy "Active admins can manage news"
  on public.news_articles for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

-- committee_members policies
drop policy if exists "Public can read active members" on public.committee_members;
create policy "Public can read active members"
  on public.committee_members for select
  using (is_active = true or public.is_active_admin());

drop policy if exists "Admins can manage members" on public.committee_members;
create policy "Admins can manage members"
  on public.committee_members for all
  using (public.has_admin_role(array['super_admin', 'admin']))
  with check (public.has_admin_role(array['super_admin', 'admin']));

-- notices policies
drop policy if exists "Public can read published notices" on public.notices;
create policy "Public can read published notices"
  on public.notices for select
  using (is_published = true or public.is_active_admin());

drop policy if exists "Active admins can manage notices" on public.notices;
create policy "Active admins can manage notices"
  on public.notices for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

-- programs policies
drop policy if exists "Public can read published programs" on public.programs;
create policy "Public can read published programs"
  on public.programs for select
  using (is_published = true or public.is_active_admin());

drop policy if exists "Active admins can manage programs" on public.programs;
create policy "Active admins can manage programs"
  on public.programs for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

-- gallery_images policies
drop policy if exists "Public can read published gallery" on public.gallery_images;
create policy "Public can read published gallery"
  on public.gallery_images for select
  using (is_published = true or public.is_active_admin());

drop policy if exists "Active admins can manage gallery" on public.gallery_images;
create policy "Active admins can manage gallery"
  on public.gallery_images for all
  using (public.is_active_admin())
  with check (public.is_active_admin());

-- contact_messages policies (Anyone can insert, Admins can read/update/delete)
drop policy if exists "Public can submit contact message" on public.contact_messages;
create policy "Public can submit contact message"
  on public.contact_messages for insert
  with check (
    char_length(trim(name)) >= 2
    and char_length(trim(subject)) >= 2
    and char_length(trim(message)) >= 5
  );

drop policy if exists "Admins can view and manage contact messages" on public.contact_messages;
create policy "Admins can view and manage contact messages"
  on public.contact_messages for select
  using (public.is_active_admin());

drop policy if exists "Admins can update contact messages" on public.contact_messages;
create policy "Admins can update contact messages"
  on public.contact_messages for update
  using (public.is_active_admin())
  with check (public.is_active_admin());

drop policy if exists "Admins can delete contact messages" on public.contact_messages;
create policy "Admins can delete contact messages"
  on public.contact_messages for delete
  using (public.has_admin_role(array['super_admin', 'admin']));

-- analytics_events policies (Anyone can insert page view, Admins can select)
drop policy if exists "Public can insert analytics events" on public.analytics_events;
create policy "Public can insert analytics events"
  on public.analytics_events for insert
  with check (char_length(trim(page_path)) >= 1);

drop policy if exists "Admins can read analytics events" on public.analytics_events;
create policy "Admins can read analytics events"
  on public.analytics_events for select
  using (public.is_active_admin());

-- =============================================================================
-- 14. SUPABASE STORAGE BUCKET & POLICIES (ncp-media)
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ncp-media',
  'ncp-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
)
on conflict (id) do update
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];

drop policy if exists "Public can view ncp-media" on storage.objects;
create policy "Public can view ncp-media"
  on storage.objects for select
  using (bucket_id = 'ncp-media');

drop policy if exists "Active admins can upload ncp-media" on storage.objects;
create policy "Active admins can upload ncp-media"
  on storage.objects for insert
  with check (bucket_id = 'ncp-media' and public.is_active_admin());

drop policy if exists "Active admins can update ncp-media" on storage.objects;
create policy "Active admins can update ncp-media"
  on storage.objects for update
  using (bucket_id = 'ncp-media' and public.is_active_admin());

drop policy if exists "Active admins can delete ncp-media" on storage.objects;
create policy "Active admins can delete ncp-media"
  on storage.objects for delete
  using (bucket_id = 'ncp-media' and public.is_active_admin());
