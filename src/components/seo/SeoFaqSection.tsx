import React from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import type { FaqItem } from "@/lib/seo/schema";

export function SeoFaqSection({
  title = "সাধারণ জিজ্ঞাসা",
  subtitle,
  items,
}: {
  title?: string;
  subtitle?: string;
  items: FaqItem[];
}) {
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="seo-faq-heading"
      className="rounded-3xl border border-[#DBE7E1] bg-white p-5 shadow-xs sm:p-7 print:hidden"
    >
      <div className="mb-4 flex items-start gap-2.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#006A4E]/10 text-[#006A4E]">
          <HelpCircle className="h-4 w-4" />
        </div>
        <div>
          <h2
            id="seo-faq-heading"
            className="text-base font-bold text-[#0D1B16] sm:text-lg"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="divide-y divide-slate-100 rounded-2xl border border-[#DBE7E1]/80 bg-[#F9FCFA]">
        {items.map((item, idx) => (
          <details key={idx} className="group px-4 py-3.5 sm:px-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-[#0D1B16] transition hover:text-[#006A4E]">
              <span>{item.question}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-[#006A4E] transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <p className="mt-2.5 pr-6 text-xs leading-relaxed text-slate-600 sm:text-sm">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
