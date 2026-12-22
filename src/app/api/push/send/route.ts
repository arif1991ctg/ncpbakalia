import { NextResponse } from "next/server";
import { getAdminSession, isSuperAdmin } from "@/lib/data/admin-auth";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  getConfiguredWebPush,
  sanitizePushTargetUrl,
} from "@/lib/push/config";

interface StoredPushSub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  platform?: string;
}

const ALLOWED_TAGS = new Set(["ঘোষণা", "সংবাদ", "নোটিশ", "কর্মসূচি", "জরুরি"]);

export async function POST(request: Request) {
  const { session, isConfigured } = await getAdminSession();
  if (!isConfigured) {
    return NextResponse.json(
      { ok: false, message: "ডাটাবেস কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }
  if (!session || !isSuperAdmin(session.profile)) {
    return NextResponse.json(
      { ok: false, message: "শুধুমাত্র সুপার এডমিন পুশ নোটিফিকেশন পাঠাতে পারবেন।" },
      { status: 403 }
    );
  }

  const pushSetup = getConfiguredWebPush();
  if (!pushSetup.ok) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "VAPID কী কনফিগার করা হয়নি। Environment Variables-এ NEXT_PUBLIC_VAPID_PUBLIC_KEY এবং VAPID_PRIVATE_KEY যুক্ত করুন।",
      },
      { status: 503 }
    );
  }

  let body: {
    title?: string;
    body?: string;
    url?: string;
    tag?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, message: "অবৈধ অনুরোধ ফরম্যাট।" },
      { status: 400 }
    );
  }

  const title = typeof body.title === "string" ? body.title.trim().slice(0, 90) : "";
  const message = typeof body.body === "string" ? body.body.trim().slice(0, 220) : "";
  const rawTag = typeof body.tag === "string" ? body.tag.trim() : "ঘোষণা";
  const tag = ALLOWED_TAGS.has(rawTag) ? rawTag : "ঘোষণা";
  const url = sanitizePushTargetUrl(body.url);

  if (!title || title.length < 3) {
    return NextResponse.json(
      { ok: false, message: "কমপক্ষে ৩ অক্ষরের শিরোনাম দিন।" },
      { status: 400 }
    );
  }
  if (!message || message.length < 5) {
    return NextResponse.json(
      { ok: false, message: "কমপক্ষে ৫ অক্ষরের বার্তা লিখুন।" },
      { status: 400 }
    );
  }

  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      { ok: false, message: "ডাটাবেস সংযোগ উপলব্ধ নয়।" },
      { status: 503 }
    );
  }

  const snap = await db.collection("push_subscriptions").limit(1000).get();
  if (snap.empty) {
    return NextResponse.json({
      ok: true,
      sent: 0,
      failed: 0,
      removed: 0,
      total: 0,
      message: "এখনো কোনো ব্রাউজার সাবস্ক্রাইবার নেই।",
    });
  }

  const payloadStr = JSON.stringify({
    title: `[${tag}] ${title}`,
    body: message,
    url,
    tag: `ncp-bakalia-${Date.now()}`,
  });

  let sent = 0;
  let failed = 0;
  const expiredDocIds: string[] = [];

  const docs = snap.docs;
  const BATCH_SIZE = 20;

  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const batch = docs.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (doc) => {
        const data = doc.data() as StoredPushSub;
        if (!data.endpoint || !data.keys?.p256dh || !data.keys?.auth) {
          expiredDocIds.push(doc.id);
          return;
        }
        try {
          await pushSetup.client.sendNotification(
            {
              endpoint: data.endpoint,
              keys: {
                p256dh: data.keys.p256dh,
                auth: data.keys.auth,
              },
            },
            payloadStr,
            { TTL: 86400 }
          );
          sent += 1;
        } catch (err: unknown) {
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            expiredDocIds.push(doc.id);
          } else {
            failed += 1;
          }
        }
      })
    );
  }

  // Clean up expired/unsubscribed endpoints automatically
  if (expiredDocIds.length > 0) {
    await Promise.all(
      expiredDocIds.map((id) =>
        db.collection("push_subscriptions").doc(id).delete().catch(() => {})
      )
    );
  }

  const now = new Date().toISOString();
  await db
    .collection("push_notifications_log")
    .add({
      tag,
      title,
      body: message,
      url,
      sent_count: sent,
      failed_count: failed,
      removed_count: expiredDocIds.length,
      total_targeted: docs.length,
      sent_by_id: session.userId,
      sent_by_name: session.profile.full_name,
      sent_at: now,
    })
    .catch(() => {});

  return NextResponse.json({
    ok: true,
    sent,
    failed,
    removed: expiredDocIds.length,
    total: docs.length,
    message:
      sent > 0
        ? `সফলভাবে ${sent}টি ব্রাউজারে পুশ নোটিফিকেশন পাঠানো হয়েছে!`
        : "কোনো সক্রিয় ব্রাউজারে পৌঁছানো যায়নি।",
  });
}
