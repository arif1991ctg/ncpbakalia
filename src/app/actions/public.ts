"use server";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";

export interface ContactFormState {
  success: boolean;
  message: string;
}

export async function submitContactMessage(
  _prevState: ContactFormState,
  formData: FormData
): Promise<ContactFormState> {
  if (!getFirebaseAdminConfig().isConfigured) {
    return {
      success: false,
      message: "ডাটাবেস সংযোগ কনফিগার করা হয়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।",
    };
  }

  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const subject = String(formData.get("subject") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (name.length < 2) {
    return { success: false, message: "অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।" };
  }
  if (subject.length < 2) {
    return { success: false, message: "অনুগ্রহ করে বার্তার বিষয় উল্লেখ করুন।" };
  }
  if (message.length < 5) {
    return {
      success: false,
      message: "অনুগ্রহ করে বিস্তারিত বার্তা লিখুন (কমপক্ষে ৫ অক্ষর)।",
    };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, message: "সঠিক ইমেইল ঠিকানা প্রদান করুন।" };
  }

  const db = getAdminFirestore();
  if (!db) {
    return { success: false, message: "সার্ভার সংযোগে সমস্যা হয়েছে।" };
  }

  try {
    await db.collection("contact_messages").add({
      name,
      phone: phone || null,
      email: email || null,
      subject,
      message,
      status: "unread",
      created_at: new Date().toISOString(),
    });

    return {
      success: true,
      message:
        "আপনার বার্তা সফলভাবে এনসিপি বাকলিয়া থানা কমিটির নিকট পৌঁছেছে। আমরা শীঘ্রই যোগাযোগ করব।",
    };
  } catch {
    return {
      success: false,
      message: "বার্তা পাঠাতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।",
    };
  }
}

export async function trackPageView(payload: {
  pagePath: string;
  pageTitle?: string;
  newsId?: string;
}): Promise<void> {
  if (!getFirebaseAdminConfig().isConfigured) return;
  const db = getAdminFirestore();
  if (!db) return;

  const pagePath = payload.pagePath.slice(0, 200);
  if (!pagePath) return;

  const today = new Date().toISOString().slice(0, 10);
  const pageKey = encodeURIComponent(pagePath).replace(/%/g, "_").slice(0, 180) || "root";

  try {
    const writes: Promise<unknown>[] = [
      db
        .collection("analytics_meta")
        .doc("totals")
        .set({ total_views: FieldValue.increment(1) }, { merge: true }),
      db
        .collection("analytics_daily")
        .doc(today)
        .set({ date: today, views: FieldValue.increment(1) }, { merge: true }),
      db
        .collection("analytics_pages")
        .doc(pageKey)
        .set(
          { page_path: pagePath, count: FieldValue.increment(1) },
          { merge: true }
        ),
    ];

    if (payload.newsId) {
      writes.push(
        db
          .collection("news_articles")
          .doc(payload.newsId)
          .update({ views_count: FieldValue.increment(1) })
      );
    }

    await Promise.all(writes);
  } catch {
    // Non-fatal analytics failure
  }
}
