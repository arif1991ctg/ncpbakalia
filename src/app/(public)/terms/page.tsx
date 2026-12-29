import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText, ShieldAlert, Scale, ExternalLink } from "lucide-react";
import { PageBanner } from "@/components/layout/PageBanner";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { buildBreadcrumbJsonLd } from "@/lib/seo/schema";
import { getActiveHeroOgImage } from "@/lib/seo/media";
import { buildPageMetadata, getSiteUrl, safeJsonLd } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const heroImg = await getActiveHeroOgImage();
  return buildPageMetadata({
    title: "ব্যবহারের শর্তাবলি (Terms of Use)",
    description:
      "ncpbakalia.site ওয়েবসাইট ব্যবহারের শর্তাবলি, কন্টেন্ট কপিরাইট, নাগরিক সেবা ও তৃতীয় পক্ষের বিজ্ঞাপন সংক্রান্ত দায়মুক্তি নীতিমালা।",
    path: "/terms",
    image: heroImg,
    imageAlt: "ব্যবহারের শর্তাবলি — এনসিপি বাকলিয়া থানা কমিটি",
    keywords: [
      "Terms of Use",
      "ব্যবহারের শর্তাবলি",
      "ncpbakalia terms",
      "Disclaimer NCP Bakalia",
    ],
  });
}

export default function TermsOfUsePage() {
  const hostname = new URL(getSiteUrl()).hostname;
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "হোম", path: "/" },
    { name: "ব্যবহারের শর্তাবলি", path: "/terms" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <PageViewTracker
        pagePath="/terms"
        pageTitle="ব্যবহারের শর্তাবলি | এনসিপি বাকলিয়া"
      />

      <PageBanner
        badge="TERMS & DISCLAIMER • ব্যবহারের শর্তাবলি"
        title="ব্যবহারের শর্তাবলি ও দায়মুক্তি"
        subtitle="ncpbakalia.site ডিজিটাল পোর্টাল ব্যবহারের নিয়মাবলি, কপিরাইট এবং নাগরিক সেবা ও বিজ্ঞাপন সংক্রান্ত দায়বদ্ধতা।"
        breadcrumbLabel="ব্যবহারের শর্তাবলি"
      />

      <section className="bg-[#F4F8F6] py-8 sm:py-12">
        <div className="mx-auto max-w-4xl space-y-6 px-4 sm:px-6 lg:px-8">
          <div className="space-y-6 rounded-3xl border border-[#DBE7E1] bg-white p-6 shadow-xs sm:p-8">
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#006A4E]" />
              <div className="text-xs leading-relaxed text-[#0D1B16] sm:text-sm">
                <span className="font-bold">{hostname}</span> ওয়েবসাইটে প্রবেশ ও
                ব্যবহারের মাধ্যমে আপনি নিচের শর্তাবলি ও আমাদের{" "}
                <Link href="/privacy" className="font-bold text-[#006A4E] underline">
                  গোপনীয়তা নীতিতে
                </Link>{" "}
                সম্মতি প্রদান করছেন।
              </div>
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-slate-700">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#004D38] sm:text-lg">
                  <Scale className="h-4 w-4 text-[#006A4E]" />
                  <span>১. প্রকাশিত সংবাদ, নোটিশ ও তথ্যের ব্যবহার</span>
                </h2>
                <p className="mt-1.5">
                  এই পোর্টালে প্রকাশিত স্থানীয় সংবাদ, সাংগঠনিক কর্মসূচি, নোটিশ,
                  ভোটার পরিসংখ্যান ও নাগরিক সহায়তা তথ্য সর্বসাধারণের তথ্যের জন্য
                  প্রকাশিত। সঠিক সূত্র উল্লেখ ব্যতীত বাণিজ্যিক উদ্দেশ্যে সম্পূর্ণ
                  কন্টেন্ট অনুমোদনহীন পুনঃপ্রকাশ করা যাবে না।
                </p>
              </div>

              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#004D38] sm:text-lg">
                  <ShieldAlert className="h-4 w-4 text-[#C82834]" />
                  <span>২. জরুরি সেবা, রক্তদান ও নাগরিক সমস্যা বোর্ড</span>
                </h2>
                <p className="mt-1.5">
                  জরুরি হেল্পলাইন (৯৯৯, ফায়ার সার্ভিস, হাসপাতাল, ব্লাড ব্যাংক) ও
                  স্বেচ্ছাসেবী রক্তদান নেটওয়ার্ক কেবল জনকল্যাণমূলক সমন্বয়ের মাধ্যম।
                  প্রাণঘাতী জরুরি অবস্থায় ওয়েবসাইটের সমন্বয়ের পাশাপাশি নিকটস্থ
                  হাসপাতাল বা জাতীয় জরুরি সেবা ৯৯৯-এ সরাসরি যোগাযোগ করার অনুরোধ
                  থাকল। কোনো মিথ্যা অভিযোগ, ভুয়া রক্তের আবেদন বা অসৎ উদ্দেশ্যে
                  ফর্ম ব্যবহার করা আইনত নিষিদ্ধ।
                </p>
              </div>

              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#004D38] sm:text-lg">
                  <ExternalLink className="h-4 w-4 text-[#006A4E]" />
                  <span>৩. তৃতীয় পক্ষের লিংক ও বিজ্ঞাপন</span>
                </h2>
                <p className="mt-1.5">
                  ওয়েবসাইটের পরিচালন ব্যয় নির্বাহের জন্য প্রদর্শিত তৃতীয় পক্ষের
                  বিজ্ঞাপন (যেমন Google AdSense) বা বহিরাগত রেফারেন্স লিংকের বিষয়বস্তুর
                  জন্য এনসিপি বাকলিয়া থানা কমিটি সরাসরি দায়বদ্ধ নয়। বিজ্ঞাপন
                  সংক্রান্ত কুকি ও গোপনীয়তা জানতে{" "}
                  <Link href="/privacy" className="font-bold text-[#006A4E] underline">
                    গোপনীয়তা নীতি
                  </Link>{" "}
                  দেখুন।
                </p>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-[#004D38] sm:text-lg">
                  ৪. পরিবর্তন ও যোগাযোগ
                </h2>
                <p className="mt-1.5">
                  সময় ও প্রয়োজনের পরিপ্রেক্ষিতে কর্তৃপক্ষ এই শর্তাবলি হালনাগাদ করার
                  অধিকার সংরক্ষণ করে। যেকোনো প্রশ্ন বা সংশোধনের অনুরোধের জন্য{" "}
                  <Link href="/contact" className="font-bold text-[#006A4E] underline">
                    যোগাযোগ পাতায়
                  </Link>{" "}
                  অথবা{" "}
                  <a
                    href="mailto:ncpbakalia@gmail.com"
                    className="font-bold text-[#006A4E] underline"
                  >
                    ncpbakalia@gmail.com
                  </a>{" "}
                  ঠিকানায় যোগাযোগ করুন।
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
              <Link
                href="/privacy"
                className="inline-flex items-center rounded-xl border border-[#DBE7E1] px-5 py-2.5 text-xs font-bold text-[#004D38] transition hover:bg-[#F4F8F6] sm:text-sm"
              >
                গোপনীয়তা নীতি দেখুন
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#004D38] sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>হোমপেজে ফিরে যান</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
