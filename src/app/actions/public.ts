"use server";

import { getSupabaseConfig } from "@/lib/supabase/config";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

export interface ContactFormState {
  success: boolean;
  message: string;
}

export async function submitContactMessage(
  _prevState: ContactFormState,
  formData: FormData
): Promise<ContactFormState> {
  if (!getSupabaseConfig().isConfigured) {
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

  const supabase = createPublicSupabaseClient();
  if (!supabase) {
    return { success: false, message: "সার্ভার সংযোগে সমস্যা হয়েছে।" };
  }

  const { error } = await supabase.from("contact_messages").insert({
    name,
    phone: phone || null,
    email: email || null,
    subject,
    message,
  });

  if (error) {
    return {
      success: false,
      message: "বার্তা পাঠাতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।",
    };
  }

  return {
    success: true,
    message:
      "আপনার বার্তা সফলভাবে এনসিপি বাকলিয়া থানা কমিটির নিকট পৌঁছেছে। আমরা শীঘ্রই যোগাযোগ করব।",
  };
}

export async function trackPageView(payload: {
  pagePath: string;
  pageTitle?: string;
  newsId?: string;
}): Promise<void> {
  if (!getSupabaseConfig().isConfigured) return;
  const supabase = createPublicSupabaseClient();
  if (!supabase) return;

  const pagePath = payload.pagePath.slice(0, 200);
  if (!pagePath) return;

  await supabase.from("analytics_events").insert({
    page_path: pagePath,
    page_title: payload.pageTitle?.slice(0, 160) ?? null,
    news_id: payload.newsId ?? null,
  });

  if (payload.newsId) {
    await supabase.rpc("increment_news_views", {
      article_id: payload.newsId,
    });
  }
}
