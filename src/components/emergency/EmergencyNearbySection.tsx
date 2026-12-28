"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Flame,
  Hospital,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  PhoneCall,
  Pill,
  ShieldAlert,
} from "lucide-react";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

type HubKind = "all" | "police" | "fire" | "hospital";

interface Coordinates {
  lat: number;
  lng: number;
}

interface WardPreset extends Coordinates {
  id: string;
  labelBn: string;
  labelEn: string;
}

interface EmergencyHub {
  id: string;
  kind: Exclude<HubKind, "all">;
  nameBn: string;
  nameEn: string;
  addressBn: string;
  addressEn: string;
  phone: string;
  altPhone?: string;
  lat: number;
  lng: number;
}

const WARD_PRESETS: WardPreset[] = [
  {
    id: "ward_17",
    labelBn: "ওয়ার্ড ১৭ (পশ্চিম বাকলিয়া)",
    labelEn: "Ward 17 (West Bakalia)",
    lat: 22.351,
    lng: 91.8365,
  },
  {
    id: "ward_18",
    labelBn: "ওয়ার্ড ১৮ (পূর্ব বাকলিয়া)",
    labelEn: "Ward 18 (East Bakalia)",
    lat: 22.35,
    lng: 91.853,
  },
  {
    id: "ward_19",
    labelBn: "ওয়ার্ড ১৯ (দক্ষিণ বাকলিয়া)",
    labelEn: "Ward 19 (South Bakalia)",
    lat: 22.335,
    lng: 91.848,
  },
  {
    id: "ward_35",
    labelBn: "ওয়ার্ড ৩৫ (বক্সিরহাট)",
    labelEn: "Ward 35 (Boxirhat)",
    lat: 22.3339,
    lng: 91.855,
  },
];

// Curated verified Bakalia & central Chattogram emergency centers
const EMERGENCY_HUBS: EmergencyHub[] = [
  {
    id: "bakalia-ps",
    kind: "police",
    nameBn: "বাকলিয়া থানা (CMP)",
    nameEn: "Bakalia Police Station (CMP)",
    addressBn: "বাকলিয়া, চট্টগ্রাম",
    addressEn: "Bakalia, Chattogram",
    phone: "01320-052626",
    altPhone: "01320-052621",
    lat: 22.351479,
    lng: 91.851867,
  },
  {
    id: "chandanpura-fire",
    kind: "fire",
    nameBn: "চন্দনপুরা ফায়ার স্টেশন",
    nameEn: "Chandanpura Fire Station",
    addressBn: "নবাব সিরাজউদ্দৌলা রোড, চন্দনপুরা",
    addressEn: "Nawab Siraj-ud-Daulah Rd, Chandanpura",
    phone: "01730-002413",
    altPhone: "031-619575",
    lat: 22.3498,
    lng: 91.8389,
  },
  {
    id: "cmch-hospital",
    kind: "hospital",
    nameBn: "চট্টগ্রাম মেডিকেল কলেজ হাসপাতাল (চমেক)",
    nameEn: "Chattogram Medical College Hospital (CMCH)",
    addressBn: "কে.বি. ফজলুল কাদের রোড, পাঁচলাইশ",
    addressEn: "KB Fazlul Kader Rd, Panchlaish",
    phone: "02-41356220",
    altPhone: "02333360179",
    lat: 22.35934,
    lng: 91.83066,
  },
  {
    id: "general-hospital",
    kind: "hospital",
    nameBn: "চট্টগ্রাম জেনারেল হাসপাতাল (২৫০ শয্যা)",
    nameEn: "Chattogram 250-Bed General Hospital",
    addressBn: "আন্দরকিল্লা, চট্টগ্রাম",
    addressEn: "Andarkilla, Chattogram",
    phone: "01716-141834",
    altPhone: "031-616786",
    lat: 22.3412,
    lng: 91.83813,
  },
  {
    id: "chawkbazar-ps",
    kind: "police",
    nameBn: "চকবাজার থানা (CMP)",
    nameEn: "Chawkbazar Police Station (CMP)",
    addressBn: "চকবাজার, চট্টগ্রাম",
    addressEn: "Chawkbazar, Chattogram",
    phone: "01320-052653",
    altPhone: "01320-052647",
    lat: 22.35756,
    lng: 91.83912,
  },
  {
    id: "nandankanan-fire",
    kind: "fire",
    nameBn: "নন্দনকানন ফায়ার স্টেশন",
    nameEn: "Nandankanan Fire Station",
    addressBn: "নন্দনকানন, কোতোয়ালী",
    addressEn: "Nandankanan, Kotwali",
    phone: "01730-002412",
    altPhone: "031-630334",
    lat: 22.333,
    lng: 91.839,
  },
  {
    id: "memon-hospital",
    kind: "hospital",
    nameBn: "মেমন মাতৃসদন হাসপাতাল (সিটি কর্পোরেশন)",
    nameEn: "Memon Maternity Hospital (CCC)",
    addressBn: "সদরঘাট রোড, চট্টগ্রাম",
    addressEn: "Sadarghat Road, Chattogram",
    phone: "031-617169",
    lat: 22.3314,
    lng: 91.83201,
  },
  {
    id: "kalurghat-fire",
    kind: "fire",
    nameBn: "কালুরঘাট ফায়ার স্টেশন",
    nameEn: "Kalurghat Fire Station",
    addressBn: "কালুরঘাট, চট্টগ্রাম",
    addressEn: "Kalurghat, Chattogram",
    phone: "02334-470066",
    lat: 22.37,
    lng: 91.85,
  },
];

function haversineMeters(a: Coordinates, b: Coordinates): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function formatDistanceLabel(meters: number, isEn: boolean): string {
  if (meters < 1000) {
    const rounded = Math.max(50, Math.round(meters / 10) * 10);
    return isEn ? `${rounded} m` : `${toBengaliDigits(rounded)} মি.`;
  }
  const km = (meters / 1000).toFixed(1);
  return isEn ? `${km} km` : `${toBengaliDigits(km)} কিমি.`;
}

function cleanTel(num: string): string {
  return `tel:${num.replace(/[^+\d]/g, "")}`;
}

export function EmergencyNearbySection() {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const [selectedWardId, setSelectedWardId] = useState<string>("ward_18");
  const [liveCoords, setLiveCoords] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<HubKind>("all");
  const [showAll, setShowAll] = useState(false);

  const selectedWard =
    WARD_PRESETS.find((w) => w.id === selectedWardId) ?? WARD_PRESETS[1]!;

  const activeOrigin = useMemo<Coordinates>(
    () =>
      liveCoords ?? {
        lat: selectedWard.lat,
        lng: selectedWard.lng,
      },
    [liveCoords, selectedWard]
  );

  const handleRequestLiveLocation = () => {
    setGeoError(null);
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoError(
        isEn
          ? "Live GPS is unavailable on this browser. Using selected Ward."
          : "এই ব্রাউজারে লাইভ লোকেশন পাওয়া যায়নি; নির্বাচিত ওয়ার্ড অনুযায়ী দূরত্ব দেখানো হচ্ছে।"
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLiveCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setGeoError(
          err.code === 1
            ? isEn
              ? "Location permission denied. Using selected Ward area."
              : "লোকেশন অনুমতি দেওয়া হয়নি — নির্বাচিত ওয়ার্ড অনুযায়ী কাছাকাছি কেন্দ্র দেখানো হচ্ছে।"
            : isEn
              ? "Could not detect GPS right now. Using selected Ward area."
              : "এখনই GPS সিগন্যাল মেলেনি — নির্বাচিত ওয়ার্ড অনুযায়ী দেখানো হচ্ছে।"
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 120000 }
    );
  };

  const rankedHubs = useMemo(() => {
    return EMERGENCY_HUBS.filter(
      (h) => kindFilter === "all" || h.kind === kindFilter
    )
      .map((hub) => ({
        ...hub,
        distanceMeters: haversineMeters(activeOrigin, {
          lat: hub.lat,
          lng: hub.lng,
        }),
      }))
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [activeOrigin, kindFilter]);

  const visibleHubs = showAll ? rankedHubs : rankedHubs.slice(0, 3);

  const mapsSearchUrl = (query: string) =>
    liveCoords
      ? `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${liveCoords.lat},${liveCoords.lng},15z`
      : `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${selectedWard.lat},${selectedWard.lng},15z`;

  const directionsUrl = (hub: EmergencyHub) =>
    liveCoords
      ? `https://www.google.com/maps/dir/?api=1&origin=${liveCoords.lat},${liveCoords.lng}&destination=${hub.lat},${hub.lng}`
      : `https://www.google.com/maps/dir/?api=1&destination=${hub.lat},${hub.lng}`;

  const kindBadgeMeta = (kind: EmergencyHub["kind"]) => {
    switch (kind) {
      case "police":
        return {
          label: isEn ? "Police" : "থানা",
          cls: "border-emerald-200 bg-emerald-50 text-[#044532]",
          Icon: ShieldAlert,
        };
      case "fire":
        return {
          label: isEn ? "Fire" : "ফায়ার",
          cls: "border-orange-200 bg-orange-50 text-orange-900",
          Icon: Flame,
        };
      case "hospital":
        return {
          label: isEn ? "Hospital" : "হাসপাতাল",
          cls: "border-rose-200 bg-rose-50 text-[#9F1239]",
          Icon: Hospital,
        };
    }
  };

  return (
    <section
      aria-label={isEn ? "Nearby Emergency Services" : "কাছাকাছি জরুরি কেন্দ্র"}
      className="overflow-hidden rounded-3xl border border-[#CBE0D6] bg-white shadow-xs"
    >
      {/* Top Control Header */}
      <div className="border-b border-[#E3EFE9] bg-gradient-to-r from-[#F4F9F6] via-white to-[#F4F9F6] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#05513A] text-white">
                <MapPin className="h-4 w-4" />
              </span>
              <h2 className="text-base font-extrabold text-[#033F2D] sm:text-lg">
                {isEn
                  ? "Nearby Police, Fire & Hospitals"
                  : "কাছাকাছি থানা, ফায়ার স্টেশন ও হাসপাতাল"}
              </h2>
            </div>
            <p className="text-xs text-slate-600">
              {liveCoords
                ? isEn
                  ? "Sorted by your live GPS location (private, never stored)."
                  : "আপনার লাইভ GPS লোকেশন অনুযায়ী দূরত্ব সাজানো হয়েছে (সম্পূর্ণ প্রাইভেট)।"
                : isEn
                  ? `Showing nearest centers from ${selectedWard.labelEn}`
                  : `${selectedWard.labelBn} কেন্দ্র ধরে কাছাকাছি দূরত্ব দেখানো হচ্ছে`}
            </p>
          </div>

          <button
            type="button"
            disabled={locating}
            onClick={handleRequestLiveLocation}
            data-testid="emergency-live-location-btn"
            className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold shadow-xs transition active:scale-95 disabled:opacity-60 ${
              liveCoords
                ? "border border-emerald-300 bg-emerald-50 text-[#044532] hover:bg-emerald-100"
                : "bg-[#05513A] text-white hover:bg-[#033F2D]"
            }`}
          >
            {locating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LocateFixed className="h-4 w-4" />
            )}
            <span>
              {locating
                ? isEn
                  ? "Detecting..."
                  : "লোকেশন খোঁজা হচ্ছে..."
                : liveCoords
                  ? isEn
                    ? "Refresh Live GPS"
                    : "লাইভ লোকেশন সক্রিয়"
                  : isEn
                    ? "Use Live Location"
                    : "লাইভ লোকেশন চালু করুন"}
            </span>
          </button>
        </div>

        {/* Ward Quick Selector (Fallback & Instant Switcher) + Hub Kind Filter */}
        <div className="mt-3.5 flex flex-col gap-2.5 border-t border-[#E6F0EB] pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {WARD_PRESETS.map((ward) => {
              const active = !liveCoords && selectedWardId === ward.id;
              return (
                <button
                  key={ward.id}
                  type="button"
                  onClick={() => {
                    setLiveCoords(null);
                    setGeoError(null);
                    setSelectedWardId(ward.id);
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                    active
                      ? "bg-[#033F2D] text-white shadow-2xs"
                      : "border border-[#D5E6DD] bg-white text-slate-700 hover:border-[#05513A]"
                  }`}
                >
                  {isEn ? ward.labelEn : ward.labelBn}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", bn: "সব", en: "All" },
                { id: "police", bn: "থানা", en: "Police" },
                { id: "fire", bn: "ফায়ার", en: "Fire" },
                { id: "hospital", bn: "হাসপাতাল", en: "Hospital" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setKindFilter(f.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  kindFilter === f.id
                    ? "bg-[#C82834] text-white shadow-2xs"
                    : "border border-[#D5E6DD] bg-white text-slate-600 hover:border-[#05513A]"
                }`}
              >
                {isEn ? f.en : f.bn}
              </button>
            ))}
          </div>
        </div>

        {geoError && (
          <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
            {geoError}
          </p>
        )}
      </div>

      {/* Distance-Sorted Hubs Grid */}
      <div className="p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-3">
          {visibleHubs.map((hub, idx) => {
            const meta = kindBadgeMeta(hub.kind);
            const KindIcon = meta.Icon;
            return (
              <article
                key={hub.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition hover:shadow-sm ${
                  idx === 0
                    ? "border-[#05513A]/45 bg-[#F8FCFA]"
                    : "border-[#DCE8E2] bg-white"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.cls}`}
                    >
                      <KindIcon className="h-3 w-3" />
                      <span>{meta.label}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#033F2D] px-2.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums">
                      ~{formatDistanceLabel(hub.distanceMeters, isEn)}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-sm font-extrabold leading-snug text-[#0D1B16] sm:text-[15px]">
                    {isEn ? hub.nameEn : hub.nameBn}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {isEn ? hub.addressEn : hub.addressBn}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <a
                    href={cleanTel(hub.phone)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#05513A] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#033F2D]"
                  >
                    <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{hub.phone}</span>
                  </a>
                  <a
                    href={directionsUrl(hub)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={isEn ? "Open in Google Maps" : "Google Maps-এ পথ দেখুন"}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#CBE0D6] bg-[#F5F9F7] px-3 py-2 text-xs font-bold text-[#033F2D] transition hover:bg-[#E7F3EC]"
                  >
                    <Navigation className="h-3.5 w-3.5 text-[#C82834]" />
                    <span>{isEn ? "Map" : "ম্যাপ"}</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        {/* Toggle + 1-Tap Google Maps Live Nearby Search Chips */}
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          {rankedHubs.length > 3 ? (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#05513A] hover:underline"
            >
              {showAll ? (
                <>
                  <ChevronUp className="h-4 w-4" />
                  <span>{isEn ? "Show top 3 closest" : "শীর্ষ ৩টি দেখান"}</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" />
                  <span>
                    {isEn
                      ? `Show all ${rankedHubs.length} centers`
                      : `সবগুলো (${toBengaliDigits(rankedHubs.length)}টি) কেন্দ্র দেখুন`}
                  </span>
                </>
              )}
            </button>
          ) : (
            <span />
          )}

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span className="text-slate-500">
              {isEn ? "Live on Google Maps:" : "Google Maps-এ খুঁজুন:"}
            </span>
            <a
              href={mapsSearchUrl("pharmacy 24 hours")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-[#D5E6DD] bg-[#F7FBF9] px-2.5 py-1 text-[#044532] transition hover:bg-[#E7F3EC]"
            >
              <Pill className="h-3 w-3 text-[#05513A]" />
              <span>{isEn ? "Pharmacy" : "ফার্মেসি"}</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-70" />
            </a>
            <a
              href={mapsSearchUrl("hospital emergency")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-[#D5E6DD] bg-[#F7FBF9] px-2.5 py-1 text-[#044532] transition hover:bg-[#E7F3EC]"
            >
              <Building2 className="h-3 w-3 text-[#C82834]" />
              <span>{isEn ? "Hospital" : "হাসপাতাল"}</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-70" />
            </a>
            <a
              href={mapsSearchUrl("police station")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-[#D5E6DD] bg-[#F7FBF9] px-2.5 py-1 text-[#044532] transition hover:bg-[#E7F3EC]"
            >
              <ShieldAlert className="h-3 w-3 text-[#05513A]" />
              <span>{isEn ? "Police" : "পুলিশ"}</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-70" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
