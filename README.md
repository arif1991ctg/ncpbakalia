# National Citizen Party (NCP) – Bakalia Thana Committee, Chattogram Metropolitan

Official Bengali-first political organization web platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Lucide Icons**, and **Supabase** (Database, Auth, RBAC & Storage).

## Key Features

- **NCP Green Visual Identity**: Deep Green (`#006A4E`), White (`#FFFFFF`), Accent Red (`#E63946`), Bengali typography (`Hind Siliguri` & `Noto Sans Bengali`).
- **Dynamic Hero Banner**: Admin-editable title, badge, message, CTA buttons, green overlay opacity, and Supabase Storage background image.
- **Left-to-Right Sliding Announcement Ticker**: Continuous horizontal scrolling ticker moving **LEFT TO RIGHT**, pause-on-hover, dynamically managed from the admin dashboard.
- **Political News & Updates**: Categorized news (`জাতীয় রাজনীতি`, `এনসিপি সংবাদ`, `চট্টগ্রাম সংবাদ`, `বাকলিয়া সংবাদ`, `সাংগঠনিক কার্যক্রম`), featured news lead card, search & category filters, dedicated SEO-friendly `/news/[slug]` detail pages with view tracking.
- **Committee Members & Leaders**: Searchable directory organized by designation, optional contact details, photo uploads, and admin ordering.
- **Full Public Pages**:
  - `/` (হোম)
  - `/about` (আমাদের সম্পর্কে)
  - `/committee` (কমিটি পরিচিতি)
  - `/leaders` (নেতৃবৃন্দ)
  - `/news` & `/news/[slug]` (সংবাদ ও আপডেট)
  - `/programs` (কর্মসূচি)
  - `/notices` (নোটিশ বোর্ড)
  - `/gallery` (ফটো গ্যালারি)
  - `/contact` (যোগাযোগ)
- **Role-Based Admin Dashboard (`/admin`)**:
  - Supabase Authentication + `admin_profiles` RBAC (`super_admin`, `admin`, `editor`) enforced by RLS policies and server actions.
  - Analytics overview (page views, 7-day traffic, top news, category distribution, unread contact inquiries).
  - Full CRUD + Supabase Storage (`ncp-media`) image/PDF uploads.

## Supabase Setup

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Copy `.env.example` to `.env.local` and set:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   NEXT_PUBLIC_SITE_URL=https://ncp-bakalia.com
   ```
3. Run `supabase/schema.sql` in the Supabase SQL Editor to create all tables, indexes, RLS policies, storage bucket (`ncp-media`), and analytics RPCs.
4. *(Optional)* Run `supabase/seed.sql` to populate initial organization settings (`site_settings`) and starter hero banner config (`hero_settings`).
5. Create an admin user in **Supabase Authentication -> Users** and register their role in `public.admin_profiles`:
   ```sql
   insert into public.admin_profiles (id, full_name, email, role, is_active)
   values ('<AUTH_USER_UUID>', 'সুপার এডমিন', 'ncpbak@gmail.com', 'super_admin', true);
   ```

## Local Development

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` for the public website and `http://localhost:3000/admin` for the admin dashboard.
