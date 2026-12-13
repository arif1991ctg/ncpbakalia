# Deployment Guide: Netlify (Current) / Vercel + GitHub + Firebase Firestore + Cloudinary

This guide walks through deploying the **National Citizen Party (NCP) – Bakalia Thana Committee** portal using **GitHub**, **Firebase (Spark Plan — $0/mo)**, **Cloudinary (Free Plan — $0/mo)**, and **Netlify** (or **Vercel** later).

---

## Step 1: Set Up Firebase (Firestore Database & Authentication)

1. Go to [console.firebase.google.com](https://console.firebase.google.com) and create a new project (e.g., `ncp-bakalia`).
2. Enable **Authentication**:
   - Open **Build -> Authentication -> Get started**.
   - Under **Sign-in method**, enable **Email/Password**.
   - Go to **Users -> Add user** and create your admin account (e.g., `ncpbak@gmail.com`).
3. Enable **Cloud Firestore**:
   - Open **Build -> Firestore Database -> Create database**.
   - Choose a nearby location (e.g., `asia-south1` Mumbai or `asia-southeast1` Singapore) and start in **Production mode**.
   - Optional: apply [`firebase/firestore.rules`](firebase/firestore.rules) (locks down direct client Firestore reads/writes since all data goes securely through `firebase-admin` on the Next.js server).
4. Register your Admin profile in Firestore (choose Option A or Option B):
   - **Option A (Automatic First-Time Bootstrap):** Set `ADMIN_BOOTSTRAP_EMAIL=ncpbak@gmail.com` in `.env.local` / Vercel env vars. The very first time that email signs in at `/admin/login`, their `super_admin` document is created automatically in `admin_profiles`.
   - **Option B (Manual in Console):** In Firestore, create collection `admin_profiles`, set Document ID = the **User UID** from Firebase Authentication, and add fields:
     - `full_name` (string): `"সুপার এডমিন"`
     - `email` (string): `"ncpbak@gmail.com"`
     - `role` (string): `"super_admin"` *(or `"admin"` / `"editor"`)*
     - `is_active` (boolean): `true`
     - `created_at` (string): `"2026-12-02T00:00:00.000Z"`
     - `updated_at` (string): `"2026-12-02T00:00:00.000Z"`
5. Collect Firebase Credentials:
   - **Web App Config (`NEXT_PUBLIC_FIREBASE_*`)**: **Project Settings -> General -> Your apps -> Web (`</>`)** -> copy `apiKey`, `authDomain`, `projectId`, `appId`, `messagingSenderId`.
   - **Service Account (`FIREBASE_*`)**: **Project Settings -> Service accounts -> Generate new private key** -> from the downloaded JSON file, copy `project_id`, `client_email`, and `private_key`.

---

## Step 2: Set Up Cloudinary (Image & PDF Storage)

1. Sign up / log in at [cloudinary.com](https://cloudinary.com).
2. From the **Cloudinary Dashboard** (or **Settings -> API Keys**), copy:
   - `Cloud Name` -> `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`
   - `API Key` -> `CLOUDINARY_API_KEY`
   - `API Secret` -> `CLOUDINARY_API_SECRET`
3. Uploads are automatically signed on your Next.js server (`/api/cloudinary/sign` — requires authenticated admin session) and organized under `ncp-bakalia/{news,members,gallery,hero,notices}`.

---

## Step 3: Push Code to GitHub & Deploy on Netlify (`ncpbakalia.netlify.app`)

1. Push to your GitHub repository:
   ```bash
   git push -u origin main
   ```
2. Open **Netlify Dashboard -> Site configuration -> Environment variables** for `ncpbakalia.netlify.app` and add:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY` *(paste the full private key including `-----BEGIN PRIVATE KEY-----` ... `-----END PRIVATE KEY-----`)*
   - `ADMIN_BOOTSTRAP_EMAIL` *(optional)*
   - `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`
   - `NEXT_PUBLIC_SITE_URL` (`https://ncpbakalia.netlify.app`)
   - `SECRETS_SCAN_OMIT_KEYS` *(also configured in `netlify.toml`)*
3. Trigger a redeploy on Netlify (`Deploys -> Trigger deploy -> Clear cache and deploy site`).
4. In **Firebase Console -> Authentication -> Settings -> Authorized domains**, ensure `ncpbakalia.netlify.app` is listed (and add your Vercel / custom domain later when switching).

*(When deploying to Vercel later, import `ncpbakalia/ncpbakalia` in Vercel and copy these exact same Environment Variables there.)*
