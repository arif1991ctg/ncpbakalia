import React from "react";
import Link from "next/link";
import { AlertTriangle, Database, Inbox, ArrowRight } from "lucide-react";

export function SectionHeading({
  badge,
  title,
  subtitle,
  actionHref,
  actionLabel,
  align = "left",
}: {
  badge?: string;
  title: string;
  subtitle?: string;
  actionHref?: string;
  actionLabel?: string;
  align?: "left" | "center";
}) {
  return (
    <div
      className={`flex flex-col gap-3 ${
        align === "center"
          ? "items-center text-center"
          : "sm:flex-row sm:items-end sm:justify-between"
      }`}
    >
      <div className={align === "center" ? "max-w-2xl" : "max-w-2xl"}>
        {badge && (
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#006A4E]/20 bg-[#006A4E]/8 px-3 py-1 text-xs font-semibold text-[#006A4E]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E63946]" />
            {badge}
          </div>
        )}
        <h2 className="text-2xl font-bold tracking-tight text-[#0D1B16] sm:text-3xl">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:text-base">
            {subtitle}
          </p>
        )}
      </div>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#006A4E]/25 bg-white px-4 py-2 text-sm font-semibold text-[#006A4E] transition hover:border-[#006A4E] hover:bg-[#006A4E] hover:text-white"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  icon,
  actionHref,
  actionLabel,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#006A4E]/25 bg-[#F4F8F6]/70 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#006A4E]/10 text-[#006A4E]">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-bold text-[#0D1B16] sm:text-lg">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-600">{description}</p>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#006A4E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#004D38]"
        >
          {actionLabel}
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export function ErrorStateCard({
  title = "তথ্য লোড করতে সমস্যা হয়েছে",
  message,
}: {
  title?: string;
  message: string;
}) {
  return (
    <div className="flex items-start gap-3.5 rounded-2xl border border-[#E63946]/30 bg-red-50/70 p-5 text-[#7F1D1D]">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#E63946]" />
      <div>
        <h3 className="text-sm font-bold sm:text-base">{title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-red-900/80 sm:text-sm">
          {message}
        </p>
      </div>
    </div>
  );
}

export function SetupRequiredBanner({ context }: { context?: string }) {
  return (
    <div className="rounded-2xl border border-amber-300/70 bg-amber-50/90 p-5 text-amber-950 shadow-xs">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-200/70 text-amber-900">
          <Database className="h-5 w-5" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold sm:text-base">
            Firebase Firestore ও Cloudinary এখনো কনফিগার করা হয়নি
          </h3>
          <p className="text-xs leading-relaxed text-amber-900/90 sm:text-sm">
            {context
              ? `${context} ডায়নামিকভাবে লোড করতে `
              : "এই অংশের সকল তথ্য ডায়নামিকভাবে লোড করতে "}
            প্রজেক্ট রুটে <code className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-xs">.env.local</code> (বা Vercel Environment Variables) এ{" "}
            <code className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-xs">FIREBASE_PROJECT_ID</code>,{" "}
            <code className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-xs">FIREBASE_CLIENT_EMAIL</code>,{" "}
            <code className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-xs">FIREBASE_PRIVATE_KEY</code> এবং{" "}
            <code className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-xs">NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME</code> সেট করুন।
          </p>
        </div>
      </div>
    </div>
  );
}

export function SectionSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="animate-pulse space-y-6">
      <div className="space-y-2">
        <div className="h-5 w-28 rounded-full bg-emerald-100" />
        <div className="h-8 w-64 rounded-lg bg-slate-200" />
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
          >
            <div className="h-44 w-full bg-slate-200" />
            <div className="space-y-3 p-5">
              <div className="h-4 w-24 rounded bg-emerald-100" />
              <div className="h-5 w-5/6 rounded bg-slate-200" />
              <div className="h-4 w-full rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
