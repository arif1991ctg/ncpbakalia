import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, UserCheck, Users } from "lucide-react";
import { PageBanner } from "@/components/layout/PageBanner";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { MembershipFormClient } from "@/components/membership/MembershipFormClient";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "Join NCP — সদস্যপদ আবেদন",
    description:
      "জাতীয় নাগরিক পার্টি (এনসিপি), বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগরের অনলাইন সদস্যপদ আবেদন ও নিবন্ধন ফর্ম।",
    path: "/join",
    image: heroImg,
    imageAlt: "Join NCP — এনসিপি বাকলিয়া থানা কমিটি সদস্যপদ আবেদন",
  });
}

export default function JoinNcpPage() {
  return (
    <>
      <PageViewTracker pagePath="/join" pageTitle="Join NCP — সদস্যপদ আবেদন" />

      <PageBanner
        badge="JOIN NCP • অনলাইন সদস্য নিবন্ধন"
        title="জাতীয় নাগরিক পার্টি (এনসিপি)-তে যোগ দিন"
        subtitle="নাগরিক মর্যাদা, গণতান্ত্রিক সংস্কার ও স্বচ্ছ স্থানীয় নেতৃত্ব বিনির্মাণে বাকলিয়া থানা কমিটির সাথে যুক্ত হোন। আপনার ওয়ার্ড (১৭, ১৮, ১৯ বা ৩৫) অনুযায়ী নিচের আবেদন ফর্মটি পূরণ করুন।"
        breadcrumbLabel="সদস্যপদ আবেদন (Join NCP)"
      />

      <section className="bg-[#F4F8F6] py-8 sm:py-12">
        <div className="mx-auto max-w-5xl space-y-6 px-4 sm:px-6 lg:px-8">
          {/* Quick Trust Highlights */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#006A4E]">
                <UserCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#0D1B16]">
                  যাচাইকৃত সদস্যপদ
                </div>
                <p className="text-[11px] text-slate-600">
                  থানা কমিটির যাচাই-বাছাই শেষে অনুমোদন
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#006A4E]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#0D1B16]">
                  তথ্যের সর্বোচ্চ সুরক্ষা
                </div>
                <p className="text-[11px] text-slate-600">
                  ব্যক্তিগত তথ্য প্রকাশ্যে প্রদর্শিত হয় না
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#E63946]">
                <Users className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#0D1B16]">
                  ৪টি ওয়ার্ড সমন্বিত
                </div>
                <p className="text-[11px] text-slate-600">
                  ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫ (বাকলিয়া)
                </p>
              </div>
            </div>
          </div>

          <MembershipFormClient />

          <div className="text-center text-xs text-slate-600">
            কোনো কারিগরি সহায়তা প্রয়োজন হলে{" "}
            <Link
              href="/contact"
              className="font-bold text-[#006A4E] underline underline-offset-2"
            >
              দপ্তর সম্পাদকের সাথে যোগাযোগ করুন
            </Link>
            ।
          </div>
        </div>
      </section>
    </>
  );
}
