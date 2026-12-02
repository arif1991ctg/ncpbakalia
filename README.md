# National Citizen Party (NCP) – Bakalia Thana Committee, Chattogram Metropolitan

Official Bengali-first political organization web platform built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS**, **Lucide Icons**, **Firebase (Firestore & Auth)**, and **Cloudinary**.

## Key Features

- **NCP Green Visual Identity**: Deep Green (`#006A4E`), White (`#FFFFFF`), Accent Red (`#E63946`), Bengali typography (`Hind Siliguri` & `Noto Sans Bengali`).
- **Dynamic Hero Banner**: Admin-editable title, badge, message, CTA buttons, green overlay opacity, and Cloudinary background image.
- **Left-to-Right Sliding Announcement Ticker**: Continuous horizontal scrolling ticker moving **LEFT TO RIGHT**, pause-on-hover, dynamically managed from the admin dashboard.
- **Political News & Updates**: Categorized news (`জাতীয় রাজনীতি`, `এনসিপি সংবাদ`, `চট্টগ্রাম সংবাদ`, `বাকলিয়া সংবাদ`, `সাংগঠনিক কার্যক্রম`), featured news lead card, search & category filters, dedicated SEO-friendly `/news/[slug]` detail pages with view tracking.
- **Committee Members & Leaders**: Searchable directory organized by designation, optional contact details, Cloudinary photo uploads, and admin ordering.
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
  - Firebase Authentication + HTTP-only session cookies (`ncp_admin_session`) + Firestore `admin_profiles` RBAC (`super_admin`, `admin`, `editor`).
  - Cost-optimized Firestore analytics (page views, 7-day traffic, top news, category distribution, unread contact inquiries).
  - Full CRUD + automatic WebP image compression & signed **Cloudinary** uploads (`ncp-bakalia/*`).

## Quick Setup

See [DEPLOYMENT.md](DEPLOYMENT.md) for complete **Firebase + Cloudinary + GitHub + Vercel** setup instructions.

```bash
npm install
cp .env.example .env.local
# Fill Firebase & Cloudinary credentials in .env.local
npm run dev
```

Visit `http://localhost:3000` for the public website and `http://localhost:3000/admin` for the admin dashboard.
