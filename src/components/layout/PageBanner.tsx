import React from "react";
import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";

export function PageBanner({
  title,
  subtitle,
  badge,
  breadcrumbLabel,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  breadcrumbLabel: string;
}) {
  return (
    <section className="relative overflow-hidden border-b border-[#004D38] bg-gradient-to-br from-[#003325] via-[#006A4E] to-[#004D38] text-white print:hidden">
      <div className="ncp-civic-pattern absolute inset-0 opacity-75" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#E63946]/20 blur-3xl"
      />
      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <nav
          aria-label="ব্রেডক্রাম্ব"
          className="mb-4 flex items-center gap-1.5 text-xs font-medium text-emerald-100/85"
        >
          <Link
            href="/"
            className="inline-flex items-center gap-1 transition hover:text-white"
          >
            <Home className="h-3.5 w-3.5" />
            <span>হোম</span>
          </Link>
          <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          <span className="font-semibold text-white">{breadcrumbLabel}</span>
        </nav>

        {badge && (
          <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-100">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E63946]" />
            {badge}
          </div>
        )}

        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-emerald-100/90 sm:text-base">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
