"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Ambulance,
  Building2,
  Check,
  Copy,
  Droplets,
  Flame,
  HeartPulse,
  LifeBuoy,
  PhoneCall,
  Search,
  ShieldAlert,
  Siren,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import { EmergencyNearbySection } from "@/components/emergency/EmergencyNearbySection";

type EmergencyCategoryId =
  | "all"
  | "police_national"
  | "health_fire"
  | "utility"
  | "civic";

interface EmergencyContactItem {
  id: string;
  category: Exclude<EmergencyCategoryId, "all">;
  nameBn: string;
  nameEn: string;
  number: string;
  altNumber?: string;
  descBn: string;
  descEn: string;
  badgeBn: string;
  badgeEn: string;
  icon: LucideIcon;
  toneClass: string;
  iconClass: string;
}

const CATEGORIES: Array<{
  id: EmergencyCategoryId;
  bn: string;
  en: string;
}> = [
  { id: "all", bn: "সব সেবা", en: "All Services" },
  { id: "police_national", bn: "পুলিশ ও ৯৯৯", en: "Police & 999" },
  { id: "health_fire", bn: "অ্যাম্বুলেন্স, স্বাস্থ্য ও ফায়ার", en: "Health, Ambulance & Fire" },
  { id: "utility", bn: "বিদ্যুৎ, গ্যাস ও পানি", en: "Power, Gas & Water" },
  { id: "civic", bn: "সিটি কর্পোরেশন ও নাগরিক", en: "City Corp & Civic" },
];

const EMERGENCY_ITEMS: EmergencyContactItem[] = [
  {
    id: "nat-999",
    category: "police_national",
    nameBn: "জাতীয় জরুরি সেবা",
    nameEn: "National Emergency Service",
    number: "999",
    descBn: "পুলিশ, ফায়ার সার্ভিস ও জরুরি অ্যাম্বুলেন্স সহায়তার জন্য ২৪/৭ টোল-ফ্রি।",
    descEn: "24/7 toll-free dispatch for Police, Fire Service, and emergency Ambulance.",
    badgeBn: "২৪/৭ টোল-ফ্রি",
    badgeEn: "24/7 Toll-Free",
    icon: Siren,
    toneClass: "border-rose-200 bg-rose-50/70 text-[#9F1239]",
    iconClass: "bg-[#C82834] text-white",
  },
  {
    id: "bakalia-duty",
    category: "police_national",
    nameBn: "বাকলিয়া থানা (ডিউটি অফিসার)",
    nameEn: "Bakalia Police Station (Duty Officer)",
    number: "01320-052626",
    altNumber: "01320-052621",
    descBn: "বাকলিয়া থানার জরুরি পুলিশি সহায়তা, জিডি ও আইনশৃঙ্খলা সংক্রান্ত যোগাযোগ।",
    descEn: "Direct Bakalia Thana duty officer and emergency police assistance line.",
    badgeBn: "বাকলিয়া থানা",
    badgeEn: "Bakalia Thana",
    icon: ShieldAlert,
    toneClass: "border-emerald-200 bg-emerald-50/70 text-[#044532]",
    iconClass: "bg-[#05513A] text-white",
  },
  {
    id: "cmp-control",
    category: "police_national",
    nameBn: "চট্টগ্রাম মেট্রোপলিটন পুলিশ (CMP)",
    nameEn: "Chattogram Metropolitan Police (CMP)",
    number: "031-741375",
    altNumber: "01988-896500",
    descBn: "চট্টগ্রাম মহানগর পুলিশ কন্ট্রোল রুম (২৪ ঘণ্টা)।",
    descEn: "Chattogram Metropolitan Police 24-hour central control room.",
    badgeBn: "সিএমপি কন্ট্রোল",
    badgeEn: "CMP Control",
    icon: ShieldAlert,
    toneClass: "border-slate-200 bg-slate-50 text-slate-800",
    iconClass: "bg-slate-700 text-white",
  },
  {
    id: "health-16263",
    category: "health_fire",
    nameBn: "স্বাস্থ্য বাতায়ন ও সরকারি অ্যাম্বুলেন্স",
    nameEn: "Shastho Batayon & Ambulance Line",
    number: "16263",
    descBn: "২৪ ঘণ্টা সরকারি চিকিৎসক পরামর্শ, জরুরি স্বাস্থ্যসেবা ও অ্যাম্বুলেন্স সমন্বয়।",
    descEn: "24/7 government medical helpline, doctor advice, and ambulance support.",
    badgeBn: "স্বাস্থ্য বাতায়ন",
    badgeEn: "24/7 Health",
    icon: HeartPulse,
    toneClass: "border-emerald-200 bg-emerald-50/70 text-[#044532]",
    iconClass: "bg-emerald-700 text-white",
  },
  {
    id: "fire-102",
    category: "health_fire",
    nameBn: "ফায়ার সার্ভিস ও সিভিল ডিফেন্স",
    nameEn: "Fire Service & Civil Defence",
    number: "102",
    altNumber: "16163",
    descBn: "অগ্নিকাণ্ড, ভবন দুর্ঘটনা বা জরুরি উদ্ধার অভিযানের জাতীয় হটলাইন।",
    descEn: "National fire & rescue emergency shortcode and helpline.",
    badgeBn: "অগ্নিনির্বাপণ",
    badgeEn: "Fire & Rescue",
    icon: Flame,
    toneClass: "border-orange-200 bg-orange-50/70 text-orange-900",
    iconClass: "bg-orange-600 text-white",
  },
  {
    id: "ctg-fire",
    category: "health_fire",
    nameBn: "চট্টগ্রাম ফায়ার সার্ভিস কন্ট্রোল রুম",
    nameEn: "Chattogram Fire Control Room",
    number: "031-716326",
    altNumber: "031-716327",
    descBn: "চট্টগ্রাম আঞ্চলিক ফায়ার সার্ভিস ও অ্যাম্বুলেন্স ডিসপ্যাচ কন্ট্রোল রুম।",
    descEn: "Chattogram regional Fire Service & rescue dispatch room.",
    badgeBn: "চট্টগ্রাম ফায়ার",
    badgeEn: "Chattogram Fire",
    icon: Ambulance,
    toneClass: "border-amber-200 bg-amber-50/70 text-amber-900",
    iconClass: "bg-amber-600 text-white",
  },
  {
    id: "power-16999",
    category: "utility",
    nameBn: "বিদ্যুৎ জরুরি হেল্পলাইন (সমন্বিত)",
    nameEn: "Power Helpline (Unified)",
    number: "16999",
    descBn: "বিদ্যুৎ সংযোগ বিচ্ছিন্ন, ট্রান্সফরমার ত্রুটি ও জরুরি লাইন অভিযোগের কেন্দ্রীয় হটলাইন।",
    descEn: "Unified electricity outage, transformer fault, and distribution support.",
    badgeBn: "বিদ্যুৎ সেবা",
    badgeEn: "Electricity",
    icon: Zap,
    toneClass: "border-amber-200 bg-amber-50/70 text-amber-900",
    iconClass: "bg-amber-500 text-white",
  },
  {
    id: "bpdb-16200",
    category: "utility",
    nameBn: "বিদ্যুৎ উন্নয়ন বোর্ড (BPDB চট্টগ্রাম)",
    nameEn: "Power Development Board (BPDB)",
    number: "16200",
    descBn: "বাংলাদেশ বিদ্যুৎ উন্নয়ন বোর্ডের (পিডিবি) সরাসরি গ্রাহক সেবা ও অভিযোগ কেন্দ্র।",
    descEn: "BPDB helpline for Chattogram urban power distribution & billing queries.",
    badgeBn: "পিডিবি",
    badgeEn: "BPDB",
    icon: Zap,
    toneClass: "border-yellow-200 bg-yellow-50/70 text-yellow-900",
    iconClass: "bg-yellow-600 text-white",
  },
  {
    id: "gas-16512",
    category: "utility",
    nameBn: "কর্ণফুলী গ্যাস (KGDCL চট্টগ্রাম)",
    nameEn: "Karnaphuli Gas Emergency (KGDCL)",
    number: "16512",
    altNumber: "01730-728444",
    descBn: "গ্যাস লিকেজ, লাইন ক্ষতিগ্রস্ত বা জরুরি গ্যাস সংক্রান্ত দুর্ঘটনা প্রতিরোধ কন্ট্রোল।",
    descEn: "Chattogram gas leak and pipeline emergency control line.",
    badgeBn: "গ্যাস জরুরি",
    badgeEn: "Gas Control",
    icon: Flame,
    toneClass: "border-sky-200 bg-sky-50/70 text-sky-900",
    iconClass: "bg-sky-700 text-white",
  },
  {
    id: "wasa-16118",
    category: "utility",
    nameBn: "চট্টগ্রাম ওয়াসা (CWASA)",
    nameEn: "Chattogram WASA",
    number: "16118",
    altNumber: "09612-500800",
    descBn: "পানি সরবরাহ, পানির লাইন লিকেজ ও পয়োনিষ্কাশন সংক্রান্ত হেল্পলাইন।",
    descEn: "Water supply, leakage, and sewerage complaint helpline.",
    badgeBn: "পানি ও ওয়াসা",
    badgeEn: "Water Utility",
    icon: Building2,
    toneClass: "border-cyan-200 bg-cyan-50/70 text-cyan-900",
    iconClass: "bg-cyan-700 text-white",
  },
  {
    id: "ccc-16104",
    category: "civic",
    nameBn: "চট্টগ্রাম সিটি কর্পোরেশন (CCC)",
    nameEn: "Chattogram City Corporation (CCC)",
    number: "16104",
    descBn: "বর্জ্য অপসারণ, নালা-নর্দমা, সড়কবাতি ও সিটি কর্পোরেশন নাগরিক সেবা হেল্পলাইন।",
    descEn: "CCC waste management, drainage, streetlights, and municipal services.",
    badgeBn: "সিটি কর্পোরেশন",
    badgeEn: "City Corp",
    icon: Building2,
    toneClass: "border-emerald-200 bg-emerald-50/70 text-[#044532]",
    iconClass: "bg-[#05513A] text-white",
  },
  {
    id: "govt-333",
    category: "civic",
    nameBn: "সরকারি তথ্য ও সেবা (৩৩৩)",
    nameEn: "National Info & Service (333)",
    number: "333",
    descBn: "নাগরিক ও সরকারি তথ্য, সামাজিক সমস্যা প্রতিকার ও প্রশাসনিক সহায়তা।",
    descEn: "Official government service info and social grievance helpline.",
    badgeBn: "সরকারি সেবা",
    badgeEn: "Public Info",
    icon: LifeBuoy,
    toneClass: "border-teal-200 bg-teal-50/70 text-teal-900",
    iconClass: "bg-teal-700 text-white",
  },
  {
    id: "women-109",
    category: "civic",
    nameBn: "নারী ও শিশু নির্যাতন প্রতিরোধ",
    nameEn: "Women & Child Abuse Prevention",
    number: "109",
    descBn: "নারী ও শিশুর ওপর যেকোনো নির্যাতন বা হয়রানি প্রতিরোধে ২৪/৭ টোল-ফ্রি।",
    descEn: "24/7 toll-free protection helpline for women and children.",
    badgeBn: "সুরক্ষা (২৪/৭)",
    badgeEn: "Protection",
    icon: ShieldAlert,
    toneClass: "border-purple-200 bg-purple-50/70 text-purple-900",
    iconClass: "bg-purple-700 text-white",
  },
  {
    id: "acc-106",
    category: "civic",
    nameBn: "দুর্নীতি দমন কমিশন (দুদক)",
    nameEn: "Anti-Corruption Commission (ACC)",
    number: "106",
    descBn: "সরকারি দপ্তরে ঘুষ বা অনিয়ম সংক্রান্ত সরাসরি অভিযোগের টোল-ফ্রি হটলাইন।",
    descEn: "Toll-free hotline for reporting corruption and irregularities.",
    badgeBn: "দুদক হটলাইন",
    badgeEn: "ACC Hotline",
    icon: ShieldAlert,
    toneClass: "border-slate-200 bg-slate-50 text-slate-800",
    iconClass: "bg-slate-800 text-white",
  },
];

function cleanTel(num: string): string {
  return `tel:${num.replace(/[^+\d]/g, "")}`;
}

export function EmergencyDirectoryClient() {
  const [lang] = useSiteLanguage();
  const [category, setCategory] = useState<EmergencyCategoryId>("all");
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EMERGENCY_ITEMS.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.nameBn.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.number.toLowerCase().includes(q) ||
        (item.altNumber ?? "").toLowerCase().includes(q) ||
        item.descBn.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const handleCopy = async (id: string, num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Instant 1-Tap SOS Quick Dial Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3.5">
        {[
          { num: "999", labelBn: "জাতীয় জরুরি", labelEn: "Emergency", tone: "bg-[#C82834] text-white" },
          { num: "16263", labelBn: "স্বাস্থ্য ও অ্যাম্বুলেন্স", labelEn: "Health & Ambulance", tone: "bg-[#05513A] text-white" },
          { num: "102", labelBn: "ফায়ার সার্ভিস", labelEn: "Fire Service", tone: "bg-orange-600 text-white" },
          { num: "16999", labelBn: "বিদ্যুৎ হেল্পলাইন", labelEn: "Power Helpline", tone: "bg-amber-600 text-white" },
        ].map((sos) => (
          <a
            key={sos.num}
            href={cleanTel(sos.num)}
            className={`flex flex-col items-center justify-center rounded-2xl p-3.5 text-center shadow-sm transition hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] sm:p-4 ${sos.tone}`}
          >
            <div className="flex items-center gap-1.5 text-xl font-black tracking-wide tabular-nums sm:text-2xl">
              <PhoneCall className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
              <span>{sos.num}</span>
            </div>
            <span className="mt-1 text-[11px] font-bold opacity-95 sm:text-xs">
              {lang === "en" ? sos.labelEn : sos.labelBn}
            </span>
          </a>
        ))}
      </div>

      {/* Hybrid Live Location & Ward Emergency Nearby Directory */}
      <EmergencyNearbySection />

      {/* Search + Category Filter Bar */}
      <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-[#F5F9F7] p-3.5 sm:p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === "en"
                ? "Search helpline (e.g. 999, power, gas, Bakalia police, CCC)..."
                : "সেবা বা নম্বর খুঁজুন (যেমন: বিদ্যুৎ, গ্যাস, অ্যাম্বুলেন্স, 999, বাকলিয়া থানা)..."
            }
            className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2.5 pl-10 pr-4 text-xs font-medium text-slate-800 outline-hidden focus:border-[#05513A] sm:text-sm"
          />
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                category === c.id
                  ? "bg-[#05513A] text-white shadow-2xs"
                  : "border border-[#DBE7E1] bg-white text-slate-700 hover:border-[#05513A]"
              }`}
            >
              {lang === "en" ? c.en : c.bn}
            </button>
          ))}
        </div>
      </div>

      {/* Helpline Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DBE7E1] bg-white p-8 text-center text-sm text-slate-500">
          {lang === "en"
            ? "No matching emergency service found."
            : "আপনার খোঁজা জরুরি সেবার সাথে মিল পাওয়া যায়নি।"}
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const Icon = item.icon;
            const isCopied = copiedId === item.id;
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs transition hover:border-[#05513A]/40 hover:shadow-md sm:p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.iconClass}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${item.toneClass}`}
                    >
                      {lang === "en" ? item.badgeEn : item.badgeBn}
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-extrabold text-[#0D1B16]">
                    {lang === "en" ? item.nameEn : item.nameBn}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {lang === "en" ? item.descEn : item.descBn}
                  </p>
                </div>

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xl font-black tracking-wide text-[#033F2D] tabular-nums">
                      {item.number}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopy(item.id, item.number)}
                        aria-label={`${item.number} কপি করুন`}
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#DBE7E1] bg-[#F5F9F7] px-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span>{lang === "en" ? "Copied" : "কপি"}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>{lang === "en" ? "Copy" : "কপি"}</span>
                          </>
                        )}
                      </button>
                      <a
                        href={cleanTel(item.number)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#05513A] px-3.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-[#033F2D]"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        <span>{lang === "en" ? "Call" : "কল করুন"}</span>
                      </a>
                    </div>
                  </div>

                  {item.altNumber && (
                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>{lang === "en" ? "Alternate:" : "বিকল্প নম্বর:"}</span>
                      <a
                        href={cleanTel(item.altNumber)}
                        className="font-mono font-bold text-[#05513A] underline-offset-4 hover:underline"
                      >
                        {item.altNumber}
                      </a>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Cross-Link to Bakalia Emergency Blood Donor Network */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/75 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="space-y-0.5">
          <p className="text-sm font-extrabold text-[#9F1239]">
            {lang === "en"
              ? "Need urgent blood or want to register as a donor in Bakalia?"
              : "বাকলিয়ায় জরুরি রক্তের প্রয়োজন বা ডোনার হিসেবে যুক্ত হতে চান?"}
          </p>
          <p className="text-xs text-rose-900/80">
            {lang === "en"
              ? "Request emergency blood or join the privacy-safe donor network and 24/7 blood banks."
              : "বাকলিয়া ও চট্টগ্রাম মেডিকেল অঞ্চলের স্বেচ্ছাসেবী ডোনার নেটওয়ার্ক ও ২৪/৭ ব্লাড ব্যাংক হটলাইন।"}
          </p>
        </div>
        <Link
          href="/blood"
          prefetch={false}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#C82834] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#B21F2A]"
        >
          <Droplets className="h-4 w-4" />
          <span>{lang === "en" ? "Blood Donor Network" : "রক্তদান ও ডোনার নেটওয়ার্ক"}</span>
        </Link>
      </div>

      {/* Helpful Cross-Link to Bakalia Civic Issues */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#DBE7E1] bg-[#F5F9F7] p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="space-y-0.5">
          <p className="text-sm font-extrabold text-[#033F2D]">
            {lang === "en"
              ? "Need help with local Bakalia ward issues?"
              : "এলাকার রাস্তা, জলাবদ্ধতা বা বর্জ্য সমস্যা নিয়ে আমাদের সহায়তা চান?"}
          </p>
          <p className="text-xs text-slate-600">
            {lang === "en"
              ? "Submit a civic issue for Wards 17, 18, 19 & 35 directly to our team."
              : "ওয়ার্ড ১৭, ১৮, ১৯ ও ৩৫-এর যেকোনো নাগরিক সমস্যা সরাসরি এনসিপি বাকলিয়া কমিটিকে জানান।"}
          </p>
        </div>
        <Link
          href="/issues?report=1"
          prefetch={false}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#05513A] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#033F2D]"
        >
          <LifeBuoy className="h-4 w-4" />
          <span>{lang === "en" ? "Citizen Help & Issues" : "নাগরিক সাহায্য ও সমস্যা"}</span>
        </Link>
      </div>
    </div>
  );
}
