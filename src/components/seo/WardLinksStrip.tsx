import React from "react";
import Link from "next/link";
import { MapPin, ArrowUpRight } from "lucide-react";
import { BAKALIA_WARDS } from "@/lib/seo/wards";

export function WardLinksStrip({
  activeSlug,
  heading = "ওয়ার্ডভিত্তিক স্থানীয় তথ্য ও সেবা",
}: {
  activeSlug?: string;
  heading?: string;
}) {
  return (
    <section
      aria-label={heading}
      className="rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center gap-2 text-xs font-bold text-[#004D38] sm:text-sm">
        <MapPin className="h-4 w-4 text-[#E63946]" />
        <span>{heading}</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {BAKALIA_WARDS.map((ward) => {
          const isActive = ward.slug === activeSlug;
          return (
            <Link
              key={ward.slug}
              href={`/ward/${ward.slug}`}
              prefetch={false}
              className={`inline-flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
                isActive
                  ? "border-[#006A4E] bg-[#006A4E] text-white"
                  : "border-[#DBE7E1] bg-white text-[#0D1B16] hover:border-[#006A4E]/60 hover:text-[#006A4E]"
              }`}
            >
              <span className="truncate">{ward.shortNameBn}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-75" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
