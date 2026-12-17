"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Clock, MapPin, Search, UserCheck } from "lucide-react";
import type { ProgramItem } from "@/types/database";
import {
  formatBengaliDate,
  getDayMonthPartsBn,
  getProgramStatusMeta,
  toBengaliDigits,
} from "@/lib/utils/bengali";
import { EmptyStateCard } from "@/components/ui/StateBlocks";
import { SmartImage } from "@/components/ui/SmartImage";

export function ProgramsDirectoryClient({
  programs,
}: {
  programs: ProgramItem[];
}) {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return programs.filter((p) => {
      const sMatch = statusFilter === "all" || p.status === statusFilter;
      if (!sMatch) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.venue.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [programs, statusFilter, searchQuery]);

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {[
              { id: "all", label: `সব কর্মসূচি (${toBengaliDigits(programs.length)})` },
              { id: "upcoming", label: "আসন্ন কর্মসূচি" },
              { id: "ongoing", label: "চলমান কর্মসূচি" },
              { id: "completed", label: "সম্পন্ন হয়েছে" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:text-sm ${
                  statusFilter === tab.id
                    ? "bg-[#006A4E] text-white"
                    : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="কর্মসূচি বা স্থান খুঁজুন..."
              aria-label="কর্মসূচি খুঁজুন"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2.5 pl-10 pr-4 text-sm focus:border-[#006A4E] focus:outline-hidden"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyStateCard
          icon={<Calendar className="h-6 w-6" />}
          title="কোনো কর্মসূচি পাওয়া যায়নি"
          description="এই মুহূর্তে কোনো কর্মসূচি প্রকাশিত হয়নি অথবা নির্বাচিত ফিল্টারের সাথে কোনো কর্মসূচি মেলেনি।"
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {filtered.map((program) => {
            const dateParts = getDayMonthPartsBn(program.program_date);
            const statusMeta = getProgramStatusMeta(program.status);
            return (
              <article
                key={program.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs transition hover:border-[#006A4E]/45 hover:shadow-lg"
              >
                {program.image_url && (
                  <div className="relative aspect-[16/8.5] w-full overflow-hidden bg-slate-100">
                    <SmartImage
                      src={program.image_url}
                      alt={program.title}
                      fill
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      className="object-cover"
                    />
                  </div>
                )}

                <div className="flex flex-1 gap-4 p-5 sm:p-6">
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#006A4E] text-white shadow-sm">
                    <span className="text-2xl font-bold leading-none">
                      {dateParts.day}
                    </span>
                    <span className="mt-1 text-[11px] font-medium text-emerald-100">
                      {dateParts.month}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {program.category}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-[#0D1B16] sm:text-xl">
                      {program.title}
                    </h2>

                    <p className="text-sm leading-relaxed text-slate-600">
                      {program.description}
                    </p>

                    <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 sm:text-sm">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 shrink-0 text-[#006A4E]" />
                        <span>
                          {formatBengaliDate(program.program_date, {
                            includeWeekday: true,
                          })}
                        </span>
                      </div>
                      {program.time_label && (
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 shrink-0 text-[#006A4E]" />
                          <span>{program.time_label}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-[#E63946]" />
                        <span>{program.venue}</span>
                      </div>
                      {program.organizer && (
                        <div className="flex items-center gap-2">
                          <UserCheck className="h-4 w-4 shrink-0 text-[#006A4E]" />
                          <span>আয়োজনে: {program.organizer}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-2">
                      <Link
                        href={`/programs/${encodeURIComponent(program.id)}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#006A4E] transition hover:text-[#004D38] sm:text-sm"
                      >
                        <span>বিস্তারিত ও শেয়ার</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
