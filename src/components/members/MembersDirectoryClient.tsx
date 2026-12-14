"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Users,
  PhoneCall,
  Mail,
  MapPin,
  X,
  ExternalLink,
} from "lucide-react";
import type { CommitteeMember } from "@/types/database";
import { EmptyStateCard } from "@/components/ui/StateBlocks";
import { SmartImage } from "@/components/ui/SmartImage";
import { toBengaliDigits } from "@/lib/utils/bengali";
import {
  TOP_LEADERS_GROUP_LABEL,
  formatTelHref,
  isCallablePhone,
  isTopLeaderDesignation,
  sortTopPairFirst,
} from "@/lib/utils/members";

function getDisplayGroupKey(designation: string): string {
  if (isTopLeaderDesignation(designation)) {
    return TOP_LEADERS_GROUP_LABEL;
  }
  return designation || "কমিটি সদস্য";
}

export function MembersDirectoryClient({
  members,
}: {
  members: CommitteeMember[];
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDesignation, setSelectedDesignation] = useState<string>("all");

  // Put আহ্বায়ক and সদস্য সচিব together first; keep all other members unchanged
  const orderedMembers = useMemo(() => sortTopPairFirst(members), [members]);

  // Unique designation pills preserving order (আহ্বায়ক ও সদস্য সচিব combined, rest unchanged)
  const designations = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const m of orderedMembers) {
      const key = getDisplayGroupKey(m.designation);
      if (key && !seen.has(key)) {
        seen.add(key);
        list.push(key);
      }
    }
    return list;
  }, [orderedMembers]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderedMembers.filter((m) => {
      const key = getDisplayGroupKey(m.designation);
      const desMatch =
        selectedDesignation === "all" || key === selectedDesignation;
      if (!desMatch) return false;
      if (!q) return true;
      return (
        m.full_name.toLowerCase().includes(q) ||
        m.designation.toLowerCase().includes(q) ||
        (m.designation_group ?? "").toLowerCase().includes(q) ||
        (m.unit_name ?? "").toLowerCase().includes(q) ||
        (m.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [orderedMembers, searchQuery, selectedDesignation]);

  // Group filtered members by designation (আহ্বায়ক ও সদস্য সচিব together at top; rest unchanged)
  const groupedByDesignation = useMemo(() => {
    const map = new Map<string, CommitteeMember[]>();
    for (const m of filteredMembers) {
      const key = getDisplayGroupKey(m.designation);
      const current = map.get(key) ?? [];
      current.push(m);
      map.set(key, current);
    }
    return Array.from(map.entries());
  }, [filteredMembers]);

  return (
    <div className="space-y-8">
      {/* Search & Designation Filter Bar */}
      <div className="rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নাম, পদবি, মোবাইল বা ওয়ার্ড দিয়ে খুঁজুন..."
              aria-label="কমিটি সদস্য খুঁজুন"
              className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2.5 pl-10 pr-9 text-sm text-[#111C18] placeholder:text-slate-400 focus:border-[#006A4E] focus:outline-hidden focus:ring-2 focus:ring-[#006A4E]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="অনুসন্ধান মুছুন"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-[#004D38]">
            <Users className="h-4 w-4 text-[#006A4E]" />
            <span>
              মোট প্রদর্শিত সদস্য: {toBengaliDigits(filteredMembers.length)} জন
            </span>
          </div>
        </div>

        {designations.length > 0 && (
          <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto border-t border-[#DBE7E1] pt-3.5 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedDesignation("all")}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                selectedDesignation === "all"
                  ? "bg-[#006A4E] text-white"
                  : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
              }`}
            >
              সকল পদবি
            </button>
            {designations.map((des) => (
              <button
                key={des}
                type="button"
                onClick={() => setSelectedDesignation(des)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  selectedDesignation === des
                    ? "bg-[#006A4E] text-white"
                    : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E]"
                }`}
              >
                {des}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grouped Members List */}
      {groupedByDesignation.length === 0 ? (
        <EmptyStateCard
          icon={<Users className="h-6 w-6" />}
          title="কোনো কমিটি সদস্য পাওয়া যায়নি"
          description={
            members.length === 0
              ? "এখনো কোনো কমিটি সদস্য যুক্ত করা হয়নি। এডমিন ড্যাশবোর্ড থেকে নেতৃবৃন্দের প্রোফাইল যোগ করুন।"
              : "আপনার অনুসন্ধানের সাথে কোনো সদস্য মেলেনি। অনুগ্রহ করে অন্য নাম বা পদবি দিয়ে খুঁজুন।"
          }
        />
      ) : (
        <div className="space-y-10 sm:space-y-12">
          {groupedByDesignation.map(([designation, groupMembers]) => (
            <section key={designation} className="space-y-4 sm:space-y-5">
              <div className="flex flex-wrap items-center gap-2 border-b-2 border-[#006A4E]/15 pb-3 sm:gap-3">
                <span className="h-5 w-1.5 rounded-full bg-[#E63946] sm:h-6" />
                <h2 className="text-lg font-bold text-[#004D38] sm:text-2xl">
                  {designation}
                </h2>
                <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 text-xs font-bold text-[#006A4E]">
                  {toBengaliDigits(groupMembers.length)} জন
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
                {groupMembers.map((member) => (
                  <article
                    key={member.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs transition duration-300 hover:-translate-y-1 hover:border-[#006A4E]/45 hover:shadow-lg"
                  >
                    <div className="relative aspect-[4/3.6] w-full overflow-hidden bg-[#F4F8F6] sm:aspect-[4/4.2]">
                      {member.photo_url ? (
                        <SmartImage
                          src={member.photo_url}
                          alt={member.full_name}
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                          className="object-cover object-top transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#006A4E]/15 to-[#004D38]/25 text-[#004D38]">
                          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#006A4E] text-2xl font-bold text-white shadow-sm">
                            {member.full_name.trim().charAt(0)}
                          </div>
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#003325]/90 via-[#003325]/35 to-transparent px-4 pb-3 pt-10">
                        <span className="inline-block rounded-md bg-[#E63946] px-2.5 py-0.5 text-xs font-bold text-white">
                          {member.designation}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-4 sm:p-5">
                      <h3 className="break-words text-base font-bold text-[#0D1B16] sm:text-lg">
                        {member.full_name}
                      </h3>

                      {member.unit_name && (
                        <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#006A4E]">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>{member.unit_name}</span>
                        </p>
                      )}

                      {member.bio && (
                        <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
                          {member.bio}
                        </p>
                      )}

                      {(member.phone || member.email || member.facebook_url) && (
                        <div className="mt-auto space-y-2.5 border-t border-slate-100 pt-3.5">
                          {member.phone && (
                            <div className="flex flex-col gap-2 rounded-xl border border-[#006A4E]/15 bg-[#F4F8F6] p-3">
                              <div className="text-base font-extrabold tracking-wide text-[#004D38] tabular-nums sm:text-lg">
                                {member.phone}
                              </div>
                              {isCallablePhone(member.phone) ? (
                                <a
                                  href={formatTelHref(member.phone)}
                                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#006A4E] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#004D38] sm:text-sm"
                                >
                                  <PhoneCall className="h-4 w-4" />
                                  <span>কল করুন</span>
                                </a>
                              ) : (
                                <span className="inline-flex w-full items-center justify-center rounded-lg border border-[#DBE7E1] bg-white px-3.5 py-2 text-xs font-semibold text-slate-500 sm:text-sm">
                                  পূর্ণাঙ্গ নম্বর এখনো যুক্ত হয়নি
                                </span>
                              )}
                            </div>
                          )}

                          {member.email && (
                            <a
                              href={`mailto:${member.email}`}
                              className="flex items-center gap-2 truncate text-xs text-slate-600 transition hover:text-[#006A4E]"
                            >
                              <Mail className="h-3.5 w-3.5 shrink-0 text-[#006A4E]" />
                              <span className="truncate">{member.email}</span>
                            </a>
                          )}

                          {member.facebook_url && (
                            <a
                              href={member.facebook_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#006A4E] hover:underline"
                            >
                              <span>ফেসবুক প্রোফাইল</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
