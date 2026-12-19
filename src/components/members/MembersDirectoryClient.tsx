"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  Search,
  Users,
  Mail,
  MapPin,
  X,
  ExternalLink,
  Award,
  ArrowRight,
  BadgeCheck,
} from "lucide-react";
import type { CommitteeMember } from "@/types/database";
import { EmptyStateCard } from "@/components/ui/StateBlocks";
import { SmartImage } from "@/components/ui/SmartImage";
import { toBengaliDigits } from "@/lib/utils/bengali";
import {
  TOP_LEADERS_GROUP_LABEL,
  isTopLeaderDesignation,
  sortTopPairFirst,
} from "@/lib/utils/members";

function getDisplayGroupKey(designation: string): string {
  if (isTopLeaderDesignation(designation)) {
    return TOP_LEADERS_GROUP_LABEL;
  }
  return designation || "কমিটি সদস্য";
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return "ন";
  return clean.charAt(0);
}

export function MembersDirectoryClient({
  members,
}: {
  members: CommitteeMember[];
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDesignation, setSelectedDesignation] = useState<string>("all");
  const [activeMember, setActiveMember] = useState<CommitteeMember | null>(null);

  useEffect(() => {
    if (!activeMember) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveMember(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeMember]);

  // Put আহ্বায়ক and সদস্য সচিব together first; keep all other members unchanged
  const orderedMembers = useMemo(() => sortTopPairFirst(members), [members]);

  // Unique designation pills with counts
  const designationStats = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of orderedMembers) {
      const key = getDisplayGroupKey(m.designation);
      if (!key) continue;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([label, count]) => ({ label, count }));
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
        (m.unit_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [orderedMembers, searchQuery, selectedDesignation]);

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
    <div className="space-y-8 sm:space-y-10">
      {/* Modern Search & Designation Filter Bar */}
      <div className="rounded-3xl border border-[#DBE7E1] bg-gradient-to-br from-[#F4F8F6] via-white to-[#F4F8F6] p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#006A4E]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নাম, পদবি বা ওয়ার্ড দিয়ে খুঁজুন..."
              aria-label="কমিটি সদস্য খুঁজুন"
              className="w-full rounded-2xl border border-[#DBE7E1] bg-white py-2.5 pl-10 pr-9 text-sm text-[#111C18] shadow-2xs placeholder:text-slate-400 focus:border-[#006A4E] focus:outline-hidden focus:ring-2 focus:ring-[#006A4E]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="অনুসন্ধান মুছুন"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#006A4E]/20 bg-[#006A4E]/8 px-3.5 py-1.5 text-xs font-bold text-[#004D38]">
              <Users className="h-3.5 w-3.5 text-[#006A4E]" />
              <span>মোট {toBengaliDigits(filteredMembers.length)} জন</span>
            </span>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1 rounded-full border border-[#DBE7E1] bg-white px-3.5 py-1.5 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#006A4E] hover:text-white"
            >
              <span>দাপ্তরিক যোগাযোগ</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {designationStats.length > 0 && (
          <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto border-t border-[#DBE7E1]/80 pt-3.5 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedDesignation("all")}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                selectedDesignation === "all"
                  ? "bg-[#006A4E] text-white shadow-xs"
                  : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E] hover:text-[#004D38]"
              }`}
            >
              সকল পদবি ({toBengaliDigits(orderedMembers.length)})
            </button>
            {designationStats.map(({ label, count }) => (
              <button
                key={label}
                type="button"
                onClick={() => setSelectedDesignation(label)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  selectedDesignation === label
                    ? "bg-[#006A4E] text-white shadow-xs"
                    : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#006A4E] hover:text-[#004D38]"
                }`}
              >
                {label}{" "}
                <span
                  className={
                    selectedDesignation === label
                      ? "text-emerald-200"
                      : "text-slate-400"
                  }
                >
                  ({toBengaliDigits(count)})
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grouped Leaders Showcase */}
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
        <div className="space-y-10 sm:space-y-14">
          {groupedByDesignation.map(([designation, groupMembers]) => {
            const isTopGroup = designation === TOP_LEADERS_GROUP_LABEL;

            return (
              <section key={designation} className="space-y-5">
                {/* Executive Section Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBE7E1] pb-3">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <span
                      className={`h-6 w-1.5 rounded-full ${
                        isTopGroup
                          ? "bg-gradient-to-b from-[#E63946] via-amber-400 to-[#006A4E]"
                          : "bg-gradient-to-b from-[#006A4E] to-[#004D38]"
                      }`}
                    />
                    <h2 className="text-lg font-extrabold text-[#003B2A] sm:text-2xl">
                      {designation}
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#006A4E]/10 px-3 py-0.5 text-xs font-bold text-[#004D38]">
                    {toBengaliDigits(groupMembers.length)} জন
                  </span>
                </div>

                {/* Top Leadership Executive Spotlight (আহ্বায়ক ও সদস্য সচিব) */}
                {isTopGroup ? (
                  <div className="grid gap-4 md:grid-cols-2 lg:gap-6">
                    {groupMembers.map((member) => (
                      <article
                        key={member.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveMember(member)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setActiveMember(member);
                          }
                        }}
                        className="group relative cursor-pointer overflow-hidden rounded-3xl border border-[#006A4E]/25 bg-gradient-to-br from-[#003325] via-[#004D38] to-[#01291e] p-4 text-white shadow-lg transition duration-300 hover:-translate-y-1 hover:border-amber-300/60 hover:shadow-xl sm:p-6"
                      >
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-amber-300/15 blur-3xl"
                        />
                        <div className="relative flex items-center gap-4 sm:gap-5">
                          <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-2xl bg-[#00281d] ring-2 ring-amber-300/75 shadow-md sm:h-36 sm:w-32">
                            {member.photo_url ? (
                              <SmartImage
                                src={member.photo_url}
                                alt={member.full_name}
                                fill
                                sizes="(max-width: 640px) 96px, 128px"
                                className="object-cover object-top transition duration-500 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#006A4E] to-[#003325] text-3xl font-extrabold text-amber-200">
                                {getInitials(member.full_name)}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#E63946] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs sm:text-xs">
                                <Award className="h-3 w-3" />
                                <span>{member.designation}</span>
                              </span>
                            </div>

                            <h3 className="flex items-start gap-1.5 break-words text-lg font-extrabold leading-snug text-white sm:text-2xl">
                              <span>{member.full_name}</span>
                              <BadgeCheck className="mt-1 h-4 w-4 shrink-0 text-amber-300 sm:h-5 sm:w-5" />
                            </h3>

                            {member.unit_name && (
                              <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-100 sm:text-sm">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                                <span className="truncate">{member.unit_name}</span>
                              </p>
                            )}

                            {member.bio && (
                              <p className="line-clamp-2 text-xs leading-relaxed text-emerald-100/80 sm:text-sm">
                                {member.bio}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-bold text-white transition group-hover:bg-white group-hover:text-[#004D38]">
                                <span>প্রোফাইল দেখুন</span>
                                <ArrowRight className="h-3 w-3" />
                              </span>
                            </div>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  /* Modern 2-Column Mobile / 4-Column Desktop Portrait Grid */
                  <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                    {groupMembers.map((member) => (
                      <article
                        key={member.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveMember(member)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setActiveMember(member);
                          }
                        }}
                        className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-2xs transition duration-300 hover:-translate-y-1 hover:border-[#006A4E]/50 hover:shadow-xl sm:rounded-3xl"
                      >
                        {/* Top Accent Strip */}
                        <div className="h-1 w-full bg-gradient-to-r from-[#006A4E] via-[#00A878] to-[#E63946] opacity-75 transition group-hover:opacity-100" />

                        {/* Portrait */}
                        <div className="relative aspect-[4/4.3] w-full overflow-hidden bg-gradient-to-b from-[#EAF2EE] to-[#F4F8F6]">
                          {member.photo_url ? (
                            <SmartImage
                              src={member.photo_url}
                              alt={member.full_name}
                              fill
                              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                              className="object-cover object-top transition duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#006A4E]/15 via-emerald-50 to-[#004D38]/20">
                              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#006A4E] to-[#003829] text-2xl font-extrabold text-white shadow-md sm:h-16 sm:w-16">
                                {getInitials(member.full_name)}
                              </div>
                            </div>
                          )}

                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#00281d]/92 via-[#003325]/45 to-transparent px-2.5 pb-2.5 pt-10 sm:px-4 sm:pb-3">
                            <span className="inline-block max-w-full truncate rounded-full border border-white/25 bg-[#006A4E]/90 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs sm:px-2.5 sm:text-[11px]">
                              {member.designation}
                            </span>
                          </div>
                        </div>

                        {/* Clean Minimal Card Body (No public mobile number) */}
                        <div className="flex flex-1 flex-col p-3 sm:p-4">
                          <h3 className="line-clamp-2 break-words text-sm font-extrabold leading-snug text-[#0D1B16] transition group-hover:text-[#006A4E] sm:text-base">
                            {member.full_name}
                          </h3>

                          {member.unit_name && (
                            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#006A4E] sm:text-xs">
                              <MapPin className="h-3 w-3 shrink-0 text-[#E63946]" />
                              <span className="truncate">{member.unit_name}</span>
                            </p>
                          )}

                          <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] font-bold text-[#006A4E] sm:pt-3 sm:text-xs">
                            <span>প্রোফাইল দেখুন</span>
                            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Subtle Privacy & Official Contact Note */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] px-4 py-3.5 text-xs text-slate-600 sm:flex-row sm:items-center sm:px-5 sm:text-sm">
        <span>
          সকল নেতৃবৃন্দের ব্যক্তিগত তথ্যের সুরক্ষায় মোবাইল নম্বর ওয়েবসাইটে প্রকাশ করা হয়নি।
          যেকোনো দাপ্তরিক প্রয়োজনে সরাসরি দপ্তর সম্পাদকের সাথে যোগাযোগ করুন।
        </span>
        <Link
          href="/contact"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#004D38]"
        >
          <span>যোগাযোগ পাতা</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Executive Profile Details Modal (No Phone Number) */}
      {activeMember &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leader-profile-name"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs sm:p-5"
            onClick={() => setActiveMember(null)}
          >
            <div
              className="relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#DBE7E1] bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setActiveMember(null)}
                aria-label="বন্ধ করুন"
                className="absolute right-3 top-3 z-20 rounded-full bg-black/35 p-2 text-white shadow-sm backdrop-blur-xs transition hover:bg-[#E63946]"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="flex-1 overflow-y-auto">
                {/* Banner placed inside scroll area so negative-margin portrait is never clipped */}
                <div className="relative h-24 w-full bg-gradient-to-r from-[#003325] via-[#004D38] to-[#006A4E] sm:h-28">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0 top-0 h-full w-40 bg-gradient-to-l from-[#E63946]/30 to-transparent"
                  />
                </div>

                <div className="px-5 pb-6 sm:px-7">
                  <div className="-mt-16 mb-4 flex flex-wrap items-end justify-between gap-3 sm:-mt-20">
                    <div className="relative z-10 aspect-[20/21] w-32 shrink-0 overflow-hidden rounded-3xl border-4 border-white bg-[#EEF5F1] shadow-xl sm:w-40">
                      {activeMember.photo_url ? (
                        <SmartImage
                          src={activeMember.photo_url}
                          alt={activeMember.full_name}
                          fill
                          sizes="(max-width: 640px) 128px, 160px"
                          className="object-contain object-center"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#006A4E] to-[#003325] text-4xl font-extrabold text-white">
                          {getInitials(activeMember.full_name)}
                        </div>
                      )}
                    </div>

                    <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#E63946] px-3 py-1 text-xs font-bold text-white shadow-xs">
                      {activeMember.designation}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <h3
                        id="leader-profile-name"
                        className="flex items-center gap-2 text-xl font-extrabold text-[#0D1B16] sm:text-2xl"
                      >
                        <span>{activeMember.full_name}</span>
                        <BadgeCheck className="h-5 w-5 shrink-0 text-[#006A4E]" />
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-slate-500 sm:text-sm">
                        জাতীয় নাগরিক পার্টি (এনসিপি) • বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর
                      </p>
                    </div>

                    {activeMember.unit_name && (
                      <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3 py-1.5 text-xs font-bold text-[#004D38]">
                        <MapPin className="h-3.5 w-3.5 text-[#E63946]" />
                        <span>{activeMember.unit_name}</span>
                      </div>
                    )}

                    {activeMember.bio && (
                      <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-sm leading-relaxed text-slate-700">
                        {activeMember.bio}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2.5 pt-2">
                      {activeMember.email && (
                        <a
                          href={`mailto:${activeMember.email}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#F4F8F6]"
                        >
                          <Mail className="h-3.5 w-3.5 text-[#006A4E]" />
                          <span className="truncate">{activeMember.email}</span>
                        </a>
                      )}
                      {activeMember.facebook_url && (
                        <a
                          href={activeMember.facebook_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#F4F8F6]"
                        >
                          <span>ফেসবুক প্রোফাইল</span>
                          <ExternalLink className="h-3.5 w-3.5 text-[#006A4E]" />
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                      <Link
                        href="/contact"
                        onClick={() => setActiveMember(null)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#004D38]"
                      >
                        <span>দাপ্তরিক যোগাযোগ করুন</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setActiveMember(null)}
                        className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
                      >
                        বন্ধ করুন
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
