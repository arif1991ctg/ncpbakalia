import React from "react";
import Link from "next/link";
import { ArrowUpRight, LifeBuoy, QrCode, Siren, UserPlus } from "lucide-react";
import { T } from "@/components/i18n/LanguageProvider";

interface QuickServiceItem {
  href: string;
  bnTitle: string;
  enTitle: string;
  bnDesc: string;
  enDesc: string;
  icon: React.ComponentType<{ className?: string }>;
  cardClass: string;
  iconWrapClass: string;
}

const QUICK_SERVICES: QuickServiceItem[] = [
  {
    href: "/issues?report=1",
    bnTitle: "নাগরিক সমস্যা",
    enTitle: "Citizen Issues",
    bnDesc: "অভিযোগ ও সমাধান",
    enDesc: "Report & track",
    icon: LifeBuoy,
    cardClass:
      "border-[#D5E6DD] bg-[#F7FBF9] hover:border-[#006A4E]/45 hover:bg-[#EFF8F3]",
    iconWrapClass: "bg-[#E0F3E9] text-[#005B3F]",
  },
  {
    href: "/emergency",
    bnTitle: "জরুরি ৯৯৯ সেবা",
    enTitle: "Emergency 999",
    bnDesc: "পুলিশ • ফায়ার • সেবা",
    enDesc: "Police & utilities",
    icon: Siren,
    cardClass:
      "border-rose-200/85 bg-[#FFF6F7] hover:border-rose-300 hover:bg-[#FFECEF]",
    iconWrapClass: "bg-rose-100 text-[#C82834]",
  },
  {
    href: "/verify",
    bnTitle: "QR কার্ড যাচাই",
    enTitle: "Verify QR Card",
    bnDesc: "আইডি ভেরিফিকেশন",
    enDesc: "Verify member ID",
    icon: QrCode,
    cardClass:
      "border-sky-200/85 bg-[#F4FAFC] hover:border-sky-300 hover:bg-[#EBF6FA]",
    iconWrapClass: "bg-sky-100 text-[#0B5E78]",
  },
  {
    href: "/join",
    bnTitle: "সদস্যপদ আবেদন",
    enTitle: "Join NCP",
    bnDesc: "অনলাইন আবেদন",
    enDesc: "Apply online",
    icon: UserPlus,
    cardClass:
      "border-amber-200/90 bg-[#FFFBF2] hover:border-amber-300 hover:bg-[#FEF4DE]",
    iconWrapClass: "bg-amber-100 text-[#9A5600]",
  },
];

export function HomeQuickServices() {
  return (
    <section
      aria-label="দ্রুত নাগরিক সেবা"
      className="relative z-10 -mt-5 pb-2 sm:-mt-6 sm:pb-3 lg:-mt-9 lg:pb-4"
    >
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#D4E3DC] bg-white p-2.5 shadow-[0_14px_34px_-12px_rgba(3,42,31,0.16)] sm:rounded-3xl sm:p-3.5 lg:border-[#C7DBD1] lg:p-3.5 lg:shadow-[0_20px_44px_-16px_rgba(3,42,31,0.18)]">
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4 lg:gap-4">
            {QUICK_SERVICES.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  className={`group flex items-center gap-2.5 rounded-xl border p-2.5 transition duration-200 hover:-translate-y-0.5 hover:shadow-xs active:scale-[0.98] sm:gap-3 sm:rounded-2xl sm:p-3.5 ${item.cardClass}`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition group-hover:scale-105 sm:h-11 sm:w-11 ${item.iconWrapClass}`}
                  >
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-[13px] font-extrabold text-[#0D1B16] sm:text-sm">
                        <T bn={item.bnTitle} en={item.enTitle} />
                      </span>
                      <ArrowUpRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#004D38] sm:block" />
                    </div>
                    <p className="mt-0.5 truncate text-[10.5px] font-semibold text-slate-600 sm:text-xs">
                      <T bn={item.bnDesc} en={item.enDesc} />
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
