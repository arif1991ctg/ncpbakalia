import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Cookie, Droplets, Lock, ShieldCheck, UserCheck } from "lucide-react";
import { PageBanner } from "@/components/layout/PageBanner";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { buildBreadcrumbJsonLd } from "@/lib/seo/schema";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata, getSiteUrl, safeJsonLd } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "গোপনীয়তা নীতি (Privacy Policy)",
    description:
      "ncpbakalia.site-এর তথ্য সংগ্রহ, NID/সদস্যপদ সুরক্ষা, কুকি (Cookies), Google AdSense তৃতীয় পক্ষের বিজ্ঞাপন নীতিমালা এবং ব্যবহারকারীর অধিকার।",
    path: "/privacy",
    image: heroImg,
    imageAlt: "গোপনীয়তা নীতি — এনসিপি বাকলিয়া থানা কমিটি",
    keywords: [
      "Privacy Policy",
      "গোপনীয়তা নীতি",
      "ncpbakalia privacy",
      "Google AdSense cookie policy",
    ],
  });
}

export default function PrivacyPolicyPage() {
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "হোম", path: "/" },
    { name: "গোপনীয়তা নীতি", path: "/privacy" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <PageViewTracker
        pagePath="/privacy"
        pageTitle="গোপনীয়তা নীতি | এনসিপি বাকলিয়া"
      />

      <PageBanner
        badge="PRIVACY & DATA PROTECTION"
        title="গোপনীয়তা নীতি (Privacy Policy)"
        subtitle="জাতীয় নাগরিক পার্টি (এনসিপি) – বাকলিয়া থানা কমিটি আপনার ব্যক্তিগত তথ্যের গোপনীয়তা ও নিরাপত্তাকে সর্বোচ্চ অগ্রাধিকার দেয়।"
        breadcrumbLabel="গোপনীয়তা নীতি"
      />

      <section className="bg-[#F4F8F6] py-8 sm:py-12">
        <div className="mx-auto max-w-4xl space-y-6 px-4 sm:px-6 lg:px-8">
          <div className="space-y-6 rounded-3xl border border-[#DBE7E1] bg-white p-6 shadow-xs sm:p-8">
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#006A4E]" />
              <div className="text-xs leading-relaxed text-[#0D1B16] sm:text-sm">
                এই নীতিমালা <span className="font-bold">{new URL(getSiteUrl()).hostname}</span>{" "}
                ও বাকলিয়া থানা কমিটির অফিসিয়াল সদস্যপদ আবেদন ব্যবস্থার মাধ্যমে
                সংগৃহীত সকল তথ্যের ক্ষেত্রে প্রযোজ্য।
              </div>
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-slate-700">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#004D38] sm:text-lg">
                  <UserCheck className="h-4 w-4 text-[#006A4E]" />
                  <span>১. আমরা কোন তথ্য সংগ্রহ করি ও কেন?</span>
                </h2>
                <p className="mt-1.5">
                  সদস্যপদ আবেদন প্রক্রিয়াকরণ, আবেদনকারীর বয়স (ন্যূনতম ১৮ বছর)
                  ও ওয়ার্ড (ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫) যাচাই এবং সাংগঠনিক যোগাযোগের
                  জন্য আপনার নাম, জন্মতারিখ, মোবাইল নম্বর, ঠিকানা, পেশা ও
                  আগ্রহের ক্ষেত্র সংগ্রহ করা হয়। ঐচ্ছিক হিসেবে প্রদত্ত পিতা-মাতার
                  নাম বা ইমেইল কেবল সাংগঠনিক নথিপত্র সমন্বয়ে ব্যবহৃত হয়।
                </p>
              </div>

              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#004D38] sm:text-lg">
                  <Lock className="h-4 w-4 text-[#E63946]" />
                  <span>২. পরিচয়পত্র (NID / জন্ম নিবন্ধন) তথ্যের সুরক্ষা</span>
                </h2>
                <p className="mt-1.5">
                  প্রাথমিক আবেদনে কোনো এনআইডি বা জন্ম নিবন্ধন ছবি আপলোড করা হয়
                  না। কেবল প্রয়োজনে ও নিরাপদ যাচাইয়ের জন্য আবেদনকারী NID বা
                  BRC নম্বর প্রদান করলে তা শক্তিশালী এনক্রিপশন (AES-256-GCM)
                  পদ্ধতিতে সংরক্ষণ করা হয়। সাধারণ পাবলিক এপিআই, ট্র্যাকিং পেইজ
                  অথবা ওয়েবসাইটের কোথাও আপনার ব্যক্তিগত পরিচয়পত্র নম্বর, ঠিকানা বা
                  মোবাইল নম্বর প্রকাশ করা হয় না।
                </p>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-[#004D38] sm:text-lg">
                  ৩. প্রবেশাধিকার ও অডিট নিয়ন্ত্রণ
                </h2>
                <p className="mt-1.5">
                  আবেদনপত্রের তথ্য কেবল বাকলিয়া থানা কমিটির দায়িত্বপ্রাপ্ত ও
                  অনুমোদিত অ্যাডমিনদের জন্য ভূমিকা-ভিত্তিক প্রবেশাধিকার (RBAC)
                  দ্বারা সংরক্ষিত। সংবেদনশীল পরিচয়পত্র নম্বর শুধুমাত্র সর্বোচ্চ
                  অনুমোদিত কর্মকর্তা যাচাইয়ের সময় দেখতে পারেন এবং প্রতিটি
                  প্রশাসনিক পদক্ষেপ অডিট লগে লিপিবদ্ধ থাকে।
                </p>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-[#004D38] sm:text-lg">
                  ৪. তথ্যের সংশোধন বা প্রত্যাহার
                </h2>
                <p className="mt-1.5">
                  আপনি আপনার প্রদত্ত তথ্য সংশোধন বা আবেদন প্রত্যাহার করতে চাইলে
                  দপ্তর সম্পাদকের সাথে{" "}
                  <Link
                    href="/contact"
                    className="font-bold text-[#006A4E] underline"
                  >
                    যোগাযোগ পাতার
                  </Link>{" "}
                  মাধ্যমে অনুরোধ জানাতে পারবেন।
                </p>
              </div>

              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#004D38] sm:text-lg">
                  <Droplets className="h-4 w-4 text-[#C82834]" />
                  <span>৫. জরুরি রক্তদান ও নাগরিক সেবা তথ্যের গোপনীয়তা</span>
                </h2>
                <p className="mt-1.5">
                  <Link href="/blood" className="font-bold text-[#006A4E] underline">
                    জরুরি রক্তদান নেটওয়ার্ক
                  </Link>{" "}
                  ও{" "}
                  <Link href="/issues" className="font-bold text-[#006A4E] underline">
                    নাগরিক সমস্যা বোর্ডে
                  </Link>{" "}
                  সংগৃহীত ব্যক্তিগত মোবাইল নম্বর ও যোগাযোগের তথ্য পাবলিক ওয়েবসাইটে
                  কখনো প্রকাশ করা হয় না; এগুলো শুধুমাত্র অনুমোদিত সমন্বয়কদের জরুরি
                  সহায়তা সমন্বয়ের জন্য সংরক্ষিত থাকে।
                </p>
              </div>

              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#004D38] sm:text-lg">
                  <Cookie className="h-4 w-4 text-[#006A4E]" />
                  <span>৬. কুকি (Cookies), অ্যানালিটিক্স ও Google AdSense বিজ্ঞাপন নীতিমালা</span>
                </h2>
                <div className="mt-1.5 space-y-2">
                  <p>
                    ওয়েবসাইটের স্বাভাবিক কার্যকারিতা (যেমন: ভাষা পছন্দ বাংলা/ইংরেজি,
                    সেশন নিরাপত্তা ও ভিজিটর পরিসংখ্যান) বজায় রাখতে কুকি ও লোকাল স্টোরেজ
                    ব্যবহৃত হয়।
                  </p>
                  <p>
                    এই ওয়েবসাইটে <strong>Google AdSense</strong>-এর মাধ্যমে তৃতীয়
                    পক্ষের বিজ্ঞাপন প্রদর্শিত হতে পারে। Google সহ তৃতীয় পক্ষের বিজ্ঞাপন
                    সরবরাহকারীরা ব্যবহারকারীর এই ওয়েবসাইট বা ইন্টারনেটের অন্যান্য ওয়েবসাইট
                    ভিজিটের ইতিহাসের ওপর ভিত্তি করে প্রাসঙ্গিক বিজ্ঞাপন দেখাতে কুকি
                    (যেমন: Google বিজ্ঞাপন ও DoubleClick কুকি) ব্যবহার করে।
                  </p>
                  <p>
                    ব্যবহারকারীরা চাইলে{" "}
                    <a
                      href="https://myadcenter.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[#006A4E] underline"
                    >
                      Google Ads Settings (My Ad Center)
                    </a>{" "}
                    ভিজিট করে ব্যক্তিগতকৃত (Personalized) বিজ্ঞাপন বন্ধ করতে পারেন অথবা{" "}
                    <a
                      href="https://policies.google.com/technologies/ads"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[#006A4E] underline"
                    >
                      Google Advertising Policy
                    </a>{" "}
                    দেখতে পারেন। এছাড়া আপনার ব্রাউজারের সেটিংস থেকেও যেকোনো সময় কুকি
                    নিয়ন্ত্রণ বা মুছে ফেলতে পারবেন।
                  </p>
                </div>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-[#004D38] sm:text-lg">
                  ৭. ব্যবহারের শর্তাবলি ও যোগাযোগ
                </h2>
                <p className="mt-1.5">
                  ওয়েবসাইট ব্যবহার সংক্রান্ত বিস্তারিত নিয়মাবলি ও দায়মুক্তির জন্য{" "}
                  <Link href="/terms" className="font-bold text-[#006A4E] underline">
                    ব্যবহারের শর্তাবলি (Terms of Use)
                  </Link>{" "}
                  পাতাটি দেখুন। নীতিমালা সংক্রান্ত যেকোনো প্রশ্নে{" "}
                  <a
                    href="mailto:ncpbakalia@gmail.com"
                    className="font-bold text-[#006A4E] underline"
                  >
                    ncpbakalia@gmail.com
                  </a>{" "}
                  ঠিকানায় বা{" "}
                  <Link href="/contact" className="font-bold text-[#006A4E] underline">
                    যোগাযোগ পাতায়
                  </Link>{" "}
                  ইমেইল করতে পারেন।
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
              <Link
                href="/terms"
                className="inline-flex items-center rounded-xl border border-[#DBE7E1] px-5 py-2.5 text-xs font-bold text-[#004D38] transition hover:bg-[#F4F8F6] sm:text-sm"
              >
                ব্যবহারের শর্তাবলি দেখুন
              </Link>
              <Link
                href="/join"
                className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#004D38] sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>সদস্য আবেদন ফর্মে ফিরে যান</span>
              </Link>
              <Link
                href="/join/track"
                className="inline-flex items-center rounded-xl border border-[#DBE7E1] px-5 py-2.5 text-xs font-bold text-[#004D38] transition hover:bg-[#F4F8F6] sm:text-sm"
              >
                আবেদন ট্র্যাক করুন
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
