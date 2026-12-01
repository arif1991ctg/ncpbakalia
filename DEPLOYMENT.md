# Deployment Guide: Vercel + GitHub + Supabase ($0/month Stack)

This guide walks through deploying the **National Citizen Party (NCP) – Bakalia Thana Committee** portal using **GitHub**, **Supabase (Free Tier)**, and **Vercel (Hobby Plan)**.

---

## Step 1: Set Up Supabase (Database, Auth & Storage)

1. Go to [supabase.com](https://supabase.com), sign in, and click **New Project**.
   - Recommended Region: **Singapore (`ap-southeast-1`)** or **Mumbai (`ap-south-1`)** for fast latency in Bangladesh.
2. Open **SQL Editor** -> **New Query**, paste the full contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   - This creates all 11 tables, RLS policies, the `ncp-media` public storage bucket, and `increment_news_views` RPC.
3. *(Optional)* Run [`supabase/seed.sql`](supabase/seed.sql) in the SQL Editor to populate initial organization info (`site_settings`) and starter hero banner config (`hero_settings`).
4. Create your first Super Admin user:
   - Go to **Authentication -> Users -> Add user -> Create new user** (e.g., `ncpbak@gmail.com` with a strong password, and check **Auto Confirm User**).
   - Copy the created user's **UUID** and run this SQL in the SQL Editor:
     ```sql
     insert into public.admin_profiles (id, full_name, email, role, is_active)
     values ('PASTE-USER-UUID-HERE', 'সুপার এডমিন', 'ncpbak@gmail.com', 'super_admin', true);
     ```
5. Copy your API keys from **Project Settings -> Data API / API Keys**:
   - `Project URL` -> `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## Step 2: Push Code to GitHub

A local Git repository has been prepared in this workspace. Create a new empty repository on [github.com/new](https://github.com/new) (e.g., `ncp-bakalia-web`), then run:

```bash
git remote add origin https://github.com/YOUR-USERNAME/ncp-bakalia-web.git
git push -u origin main
```

---

## Step 3: Deploy to Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import your `ncp-bakalia-web` GitHub repository.
2. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase anon key
   - `NEXT_PUBLIC_SITE_URL` = `https://ncp-bakalia.com` (or your `.vercel.app` URL until custom domain is linked)
3. Click **Deploy**.
4. Once deployed:
   - Add your custom domain (`ncp-bakalia.com` and `www.ncp-bakalia.com`) in **Vercel Project Settings -> Domains**.
   - In **Supabase -> Authentication -> URL Configuration**, set **Site URL** to `https://ncp-bakalia.com` and add your Vercel domain under **Redirect URLs** (`https://ncp-bakalia.com/**`).

---

## Built-in Cost-Saving Protections

- **Supabase Keep-Alive Cron (`vercel.json` -> `/api/health`)**: Runs every 3 days (`0 6 */3 * *`) to keep Supabase Free tier from auto-pausing after 7 days of inactivity.
- **Automatic Client-Side WebP Compression (`ImageUploadField.tsx`)**: Compresses uploaded photos in the browser before uploading to `ncp-media` (1-year cache-control header), keeping you well within Supabase Free tier's **1 GB storage** and **5 GB/month bandwidth**.
- **Security Headers (`next.config.ts`)**: Configured with `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy`.
