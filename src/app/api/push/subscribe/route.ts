import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import {
  detectPushPlatform,
  hashSubscriptionEndpoint,
  isAllowedPushEndpoint,
} from "@/lib/push/config";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 12;
const ipBuckets = new Map<string, { count: number; resetAt: number }>();

function checkIpLimit(headers: Headers): boolean {
  const ip =
    (headers.get("x-forwarded-for") || "").split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "unknown";
  const now = Date.now();
  if (ipBuckets.size > 1500) ipBuckets.clear();
  const cur = ipBuckets.get(ip);
  if (!cur || cur.resetAt <= now) {
    ipBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  cur.count += 1;
  return cur.count <= RATE_MAX;
}

function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (!origin) return true;
  const host = headers.get("x-forwarded-host") || headers.get("host");
  if (!host) return true;
  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) {
    return NextResponse.json({ ok: false, message: "Forbidden" }, { status: 403 });
  }
  if (!checkIpLimit(request.headers)) {
    return NextResponse.json({ ok: false, message: "Too many requests" }, { status: 429 });
  }
  if (!getFirebaseAdminConfig().isConfigured) {
    return NextResponse.json({ ok: false, message: "Database unconfigured" }, { status: 503 });
  }

  let body: {
    subscription?: {
      endpoint?: string;
      expirationTime?: number | null;
      keys?: { p256dh?: string; auth?: string };
    };
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON" }, { status: 400 });
  }

  const sub = body.subscription;
  const endpoint = typeof sub?.endpoint === "string" ? sub.endpoint.trim() : "";
  const p256dh = typeof sub?.keys?.p256dh === "string" ? sub.keys.p256dh.trim() : "";
  const auth = typeof sub?.keys?.auth === "string" ? sub.keys.auth.trim() : "";

  if (
    !endpoint ||
    endpoint.length > 1024 ||
    !isAllowedPushEndpoint(endpoint) ||
    p256dh.length < 20 ||
    p256dh.length > 256 ||
    auth.length < 10 ||
    auth.length > 128
  ) {
    return NextResponse.json(
      { ok: false, message: "Invalid push subscription" },
      { status: 400 }
    );
  }

  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json({ ok: false, message: "Database unavailable" }, { status: 503 });
  }

  const docId = hashSubscriptionEndpoint(endpoint);
  const now = new Date().toISOString();
  const ua = (request.headers.get("user-agent") ?? "").slice(0, 300);
  const platform = detectPushPlatform(ua);

  await db
    .collection("push_subscriptions")
    .doc(docId)
    .set(
      {
        endpoint,
        keys: { p256dh, auth },
        platform,
        updated_at: now,
        created_at: now,
        is_active: true,
      },
      { merge: true }
    );

  return NextResponse.json({ ok: true, id: docId });
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request.headers)) {
    return NextResponse.json({ ok: false, message: "Forbidden" }, { status: 403 });
  }
  if (!getFirebaseAdminConfig().isConfigured) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  let body: { endpoint?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
  if (!endpoint || !isAllowedPushEndpoint(endpoint)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const db = getAdminFirestore();
  if (!db) return NextResponse.json({ ok: false }, { status: 503 });

  const docId = hashSubscriptionEndpoint(endpoint);
  await db.collection("push_subscriptions").doc(docId).delete().catch(() => {});

  return NextResponse.json({ ok: true });
}
