"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  ExternalLink,
  Flame,
  Footprints,
  Hospital,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  PhoneCall,
  Pill,
  Radar,
  Share2,
  ShieldAlert,
} from "lucide-react";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

type HubKind = "all" | "police" | "fire" | "hospital";

interface Coordinates {
  lat: number;
  lng: number;
}

interface AreaPreset extends Coordinates {
  id: string;
  labelBn: string;
  labelEn: string;
  shortBn: string;
  shortEn: string;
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

interface RankedHub extends EmergencyHub {
  straightMeters: number;
  roadMeters: number;
  driveMinutes: number;
  walkMinutes: number;
  bearingDeg: number;
  dirBn: string;
  dirEn: string;
}

const AREA_PRESETS: AreaPreset[] = [
  {
    id: "ward_17",
    labelBn: "ওয়ার্ড ১৭ (পশ্চিম বাকলিয়া)",
    labelEn: "Ward 17 (West Bakalia)",
    shortBn: "পশ্চিম বাকলিয়া",
    shortEn: "West Bakalia",
    lat: 22.351,
    lng: 91.8365,
  },
  {
    id: "ward_18",
    labelBn: "ওয়ার্ড ১৮ (পূর্ব বাকলিয়া)",
    labelEn: "Ward 18 (East Bakalia)",
    shortBn: "পূর্ব বাকলিয়া",
    shortEn: "East Bakalia",
    lat: 22.35,
    lng: 91.853,
  },
  {
    id: "ward_19",
    labelBn: "ওয়ার্ড ১৯ (দক্ষিণ বাকলিয়া)",
    labelEn: "Ward 19 (South Bakalia)",
    shortBn: "দক্ষিণ বাকলিয়া",
    shortEn: "South Bakalia",
    lat: 22.335,
    lng: 91.848,
  },
  {
    id: "ward_35",
    labelBn: "ওয়ার্ড ৩৫ (বক্সিরহাট)",
    labelEn: "Ward 35 (Boxirhat)",
    shortBn: "বক্সিরহাট",
    shortEn: "Boxirhat",
    lat: 22.3339,
    lng: 91.855,
  },
  {
    id: "rahattarpul",
    labelBn: "রাহাত্তারপুল",
    labelEn: "Rahattarpul",
    shortBn: "রাহাত্তারপুল",
    shortEn: "Rahattarpul",
    lat: 22.3601,
    lng: 91.8524,
  },
  {
    id: "chaktai",
    labelBn: "চাক্তাই",
    labelEn: "Chaktai",
    shortBn: "চাক্তাই",
    shortEn: "Chaktai",
    lat: 22.3352,
    lng: 91.8572,
  },
];

const LANDMARKS_FOR_REVERSE_LABEL: Array<{
  bn: string;
  en: string;
  lat: number;
  lng: number;
}> = [
  ...AREA_PRESETS.map((a) => ({
    bn: a.shortBn,
    en: a.shortEn,
    lat: a.lat,
    lng: a.lng,
  })),
  { bn: "বহদ্দারহাট", en: "Bahaddarhat", lat: 22.3691, lng: 91.8519 },
  { bn: "চকবাজার", en: "Chawkbazar", lat: 22.35756, lng: 91.83912 },
  { bn: "আন্দরকিল্লা / কোতোয়ালী", en: "Andarkilla / Kotwali", lat: 22.3412, lng: 91.83813 },
];

// Verified Bakalia & Chattogram police, fire, and emergency hospital directory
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
    id: "kotwali-ps",
    kind: "police",
    nameBn: "কোতোয়ালী থানা (CMP)",
    nameEn: "Kotwali Police Station (CMP)",
    addressBn: "কোতোয়ালী, চট্টগ্রাম",
    addressEn: "Kotwali, Chattogram",
    phone: "01320-052599",
    lat: 22.33373,
    lng: 91.83706,
  },
  {
    id: "lamarbazar-fire",
    kind: "fire",
    nameBn: "লামাবাজার ফায়ার স্টেশন",
    nameEn: "Lamarbazar Fire Station",
    addressBn: "লামাবাজার / চাক্তাই সংলগ্ন",
    addressEn: "Lamarbazar, Chattogram",
    phone: "031-630233",
    lat: 22.3354,
    lng: 91.8504,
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
    id: "parkview-hospital",
    kind: "hospital",
    nameBn: "পার্কভিউ হাসপাতাল (২৪/৭ জরুরি)",
    nameEn: "Parkview Hospital (24/7 Emergency)",
    addressBn: "৯৪/১০৩ কাতালগঞ্জ রোড, পাঁচলাইশ",
    addressEn: "94/103 Katalganj Rd, Panchlaish",
    phone: "10619",
    altPhone: "01894-713301",
    lat: 22.3623,
    lng: 91.8343,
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

function computeBearingDeg(a: Coordinates, b: Coordinates): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

const COMPASS_SECTORS: Array<{ bn: string; en: string }> = [
  { bn: "উত্তর ↑", en: "N ↑" },
  { bn: "উত্তর-পূর্ব ↗", en: "NE ↗" },
  { bn: "পূর্ব →", en: "E →" },
  { bn: "দক্ষিণ-পূর্ব ↘", en: "SE ↘" },
  { bn: "দক্ষিণ ↓", en: "S ↓" },
  { bn: "দক্ষিণ-পশ্চিম ↙", en: "SW ↙" },
  { bn: "পশ্চিম ←", en: "W ←" },
  { bn: "উত্তর-পশ্চিম ↖", en: "NW ↖" },
];

function sectorFromBearing(deg: number): { bn: string; en: string } {
  const idx = Math.round(deg / 45) % 8;
  return COMPASS_SECTORS[idx] ?? COMPASS_SECTORS[0]!;
}

function formatDistanceLabel(meters: number, isEn: boolean): string {
  if (meters < 1000) {
    const rounded = Math.max(50, Math.round(meters / 10) * 10);
    return isEn ? `${rounded} m` : `${toBengaliDigits(rounded)} মি.`;
  }
  const km = (meters / 1000).toFixed(1);
  return isEn ? `${km} km` : `${toBengaliDigits(km)} কিমি.`;
}

function formatEtaLabel(mins: number, isEn: boolean): string {
  const val = Math.max(1, Math.round(mins));
  return isEn ? `${val} min` : `${toBengaliDigits(val)} মিনিট`;
}

function cleanTel(num: string): string {
  return `tel:${num.replace(/[^+\d]/g, "")}`;
}

export function EmergencyNearbySection() {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";

  const [selectedAreaId, setSelectedAreaId] = useState<string>("ward_18");
  const [liveState, setLiveState] = useState<{
    coords: Coordinates;
    accuracy: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [refining, setRefining] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<HubKind>("all");
  const [showAll, setShowAll] = useState(false);
  const [showRadar, setShowRadar] = useState(false);
  const [selectedRadarHubId, setSelectedRadarHubId] = useState<string | null>(
    null
  );
  const [pinCopied, setPinCopied] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const refineTimerRef = useRef<number | null>(null);

  const stopGpsRefine = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== "undefined" &&
      "geolocation" in navigator
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (refineTimerRef.current !== null) {
      window.clearTimeout(refineTimerRef.current);
      refineTimerRef.current = null;
    }
    setRefining(false);
  }, []);

  const startLiveLocation = useCallback(
    (silentAuto = false) => {
      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        if (!silentAuto) {
          setGeoError(
            isEn
              ? "Live GPS is unavailable on this browser. Showing distance for selected area."
              : "এই ব্রাউজারে লাইভ GPS পাওয়া যায়নি; নির্বাচিত এলাকা অনুযায়ী দূরত্ব দেখানো হচ্ছে।"
          );
        }
        return;
      }

      stopGpsRefine();
      if (!silentAuto) {
        setGeoError(null);
        setLocating(true);
      }

      let bestAccuracy = Infinity;

      const applyFix = (pos: GeolocationPosition) => {
        const acc = Math.round(pos.coords.accuracy || 100);
        if (acc <= bestAccuracy || !liveState) {
          bestAccuracy = acc;
          setLiveState({
            coords: {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            },
            accuracy: acc,
          });
        }
        setLocating(false);

        if (acc <= 40) {
          stopGpsRefine();
        }
      };

      // Quick fix first, then brief high-accuracy watchPosition refine (up to 6s)
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          applyFix(pos);
          if ((pos.coords.accuracy || 999) > 40) {
            setRefining(true);
            watchIdRef.current = navigator.geolocation.watchPosition(
              (betterPos) => {
                if ((betterPos.coords.accuracy || 999) < bestAccuracy) {
                  applyFix(betterPos);
                }
              },
              () => stopGpsRefine(),
              { enableHighAccuracy: true, maximumAge: 0, timeout: 6000 }
            );
            refineTimerRef.current = window.setTimeout(() => {
              stopGpsRefine();
            }, 6000);
          }
        },
        (err) => {
          setLocating(false);
          stopGpsRefine();
          if (!silentAuto) {
            setGeoError(
              err.code === 1
                ? isEn
                  ? "Location access denied. Showing nearest centers from your selected area."
                  : "লোকেশন অনুমতি দেওয়া হয়নি — নির্বাচিত এলাকা অনুযায়ী কাছাকাছি কেন্দ্র দেখানো হচ্ছে।"
                : isEn
                  ? "GPS signal unavailable right now. Using selected area."
                  : "এখনই GPS সিগন্যাল মেলেনি — নির্বাচিত এলাকা অনুযায়ী দেখানো হচ্ছে।"
            );
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    },
    [isEn, liveState, stopGpsRefine]
  );

  // Clean up any active watcher on unmount; auto-sync if user already granted geolocation earlier
  useEffect(() => {
    let active = true;
    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((perm) => {
          if (active && perm.state === "granted") {
            startLiveLocation(true);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      stopGpsRefine();
    };
    // Only check permission once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedArea =
    AREA_PRESETS.find((a) => a.id === selectedAreaId) ?? AREA_PRESETS[1]!;

  const activeOrigin = useMemo<Coordinates>(
    () =>
      liveState?.coords ?? {
        lat: selectedArea.lat,
        lng: selectedArea.lng,
      },
    [liveState, selectedArea]
  );

  // Identify closest neighborhood/landmark to give reassuring local context
  const detectedZone = useMemo(() => {
    let closest = LANDMARKS_FOR_REVERSE_LABEL[0]!;
    let minMeters = Infinity;
    for (const lm of LANDMARKS_FOR_REVERSE_LABEL) {
      const dist = haversineMeters(activeOrigin, lm);
      if (dist < minMeters) {
        minMeters = dist;
        closest = lm;
      }
    }
    return { ...closest, distanceMeters: minMeters };
  }, [activeOrigin]);

  const rankedAllHubs = useMemo<RankedHub[]>(() => {
    return EMERGENCY_HUBS.map((hub) => {
      const straightMeters = haversineMeters(activeOrigin, hub);
      // 1.32x Chittagong urban road routing factor
      const roadMeters = straightMeters * 1.32;
      // ~22 km/h urban emergency/rickshaw/car avg + ~4.8 km/h walking pace
      const driveMinutes = (roadMeters / 1000 / 22) * 60;
      const walkMinutes = (roadMeters / 1000 / 4.8) * 60;
      const bearingDeg = computeBearingDeg(activeOrigin, hub);
      const dir = sectorFromBearing(bearingDeg);
      return {
        ...hub,
        straightMeters,
        roadMeters,
        driveMinutes,
        walkMinutes,
        bearingDeg,
        dirBn: dir.bn,
        dirEn: dir.en,
      };
    }).sort((a, b) => a.straightMeters - b.straightMeters);
  }, [activeOrigin]);

  // Smart triage: when viewing "All" collapsed, show closest 1 Police + 1 Fire + 1 Hospital
  const visibleHubs = useMemo(() => {
    if (kindFilter !== "all") {
      return rankedAllHubs.filter((h) => h.kind === kindFilter);
    }
    if (showAll) return rankedAllHubs;

    const topPolice = rankedAllHubs.find((h) => h.kind === "police");
    const topFire = rankedAllHubs.find((h) => h.kind === "fire");
    const topHospital = rankedAllHubs.find((h) => h.kind === "hospital");
    return [topPolice, topFire, topHospital]
      .filter((h): h is RankedHub => Boolean(h))
      .sort((a, b) => a.straightMeters - b.straightMeters);
  }, [kindFilter, rankedAllHubs, showAll]);

  const googleMapsPinUrl = liveState
    ? `https://maps.google.com/?q=${liveState.coords.lat.toFixed(6)},${liveState.coords.lng.toFixed(6)}`
    : `https://maps.google.com/?q=${selectedArea.lat.toFixed(6)},${selectedArea.lng.toFixed(6)}`;

  const handleCopyPin = async () => {
    const label = liveState
      ? `${detectedZone.bn} সংলগ্ন`
      : selectedArea.labelBn;
    const text = isEn
      ? `My emergency location (${label}): ${googleMapsPinUrl}`
      : `আমার জরুরি লোকেশন (${label}): ${googleMapsPinUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      setPinCopied(true);
      window.setTimeout(() => setPinCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    isEn
      ? `Urgent help needed near ${detectedZone.en}. Live location: ${googleMapsPinUrl}`
      : `জরুরি সহায়তা প্রয়োজন (${detectedZone.bn} সংলগ্ন)। আমার লোকেশন: ${googleMapsPinUrl}`
  )}`;

  const mapsSearchUrl = (query: string) =>
    `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${activeOrigin.lat},${activeOrigin.lng},15z`;

  const directionsUrl = (hub: EmergencyHub) =>
    liveState
      ? `https://www.google.com/maps/dir/?api=1&origin=${liveState.coords.lat},${liveState.coords.lng}&destination=${hub.lat},${hub.lng}`
      : `https://www.google.com/maps/dir/?api=1&destination=${hub.lat},${hub.lng}`;

  const kindBadgeMeta = (kind: EmergencyHub["kind"]) => {
    switch (kind) {
      case "police":
        return {
          label: isEn ? "Nearest Police" : "নিকটস্থ থানা",
          cls: "border-emerald-200 bg-emerald-50 text-[#044532]",
          dotColor: "#059669",
          Icon: ShieldAlert,
        };
      case "fire":
        return {
          label: isEn ? "Nearest Fire" : "নিকটস্থ ফায়ার",
          cls: "border-orange-200 bg-orange-50 text-orange-900",
          dotColor: "#EA580C",
          Icon: Flame,
        };
      case "hospital":
        return {
          label: isEn ? "Nearest Hospital" : "নিকটস্থ হাসপাতাল",
          cls: "border-rose-200 bg-rose-50 text-[#9F1239]",
          dotColor: "#E11D48",
          Icon: Hospital,
        };
    }
  };

  const radarMaxMeters = Math.max(
    2500,
    Math.min(
      6000,
      rankedAllHubs[Math.min(7, rankedAllHubs.length - 1)]?.straightMeters ??
        3500
    )
  );
  const activeRadarHub =
    rankedAllHubs.find((h) => h.id === selectedRadarHubId) ??
    visibleHubs[0] ??
    rankedAllHubs[0];

  const isLowAccuracy = Boolean(liveState && liveState.accuracy > 150);

  return (
    <section
      aria-label={isEn ? "Nearby Emergency Services" : "কাছাকাছি জরুরি কেন্দ্র"}
      className="overflow-hidden rounded-3xl border border-[#CBE0D6] bg-white shadow-sm"
    >
      {/* Sleek Dark-Emerald Live Command Header */}
      <div className="bg-gradient-to-r from-[#022C20] via-[#044D38] to-[#033A2A] p-4 text-white sm:p-5">
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
                <MapPin className="h-4 w-4 text-emerald-200" />
              </span>
              <h2 className="text-base font-extrabold tracking-tight sm:text-lg">
                {isEn
                  ? "Smart Nearby Police, Fire & Hospitals"
                  : "স্মার্ট নিকটবর্তী থানা, ফায়ার ও হাসপাতাল"}
              </h2>

              {liveState && (
                <span
                  data-testid="live-gps-accuracy-badge"
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    isLowAccuracy
                      ? "bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40"
                      : "bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-300/40"
                  }`}
                >
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
                  </span>
                  <span>
                    {refining
                      ? isEn
                        ? "Refining GPS..."
                        : "নির্ভুল হচ্ছে..."
                      : isEn
                        ? `±${liveState.accuracy}m`
                        : `±${toBengaliDigits(liveState.accuracy)} মি. নির্ভুল`}
                  </span>
                </span>
              )}
            </div>

            <p className="text-xs text-emerald-100/90">
              {liveState ? (
                detectedZone.distanceMeters < 4500 ? (
                  isEn ? (
                    `Live GPS near ${detectedZone.en} • Private (never saved on server)`
                  ) : (
                    `অবস্থান: ${detectedZone.bn} সংলগ্ন • রাস্তার আনুমানিক দূরত্ব ও সময়`
                  )
                ) : isEn ? (
                  "Live GPS active • Road distance & ETA sorted"
                ) : (
                  "লাইভ GPS সক্রিয় • রাস্তার দূরত্ব ও পৌঁছানোর সময় অনুযায়ী সাজানো"
                )
              ) : isEn ? (
                `Area center: ${selectedArea.labelEn} (tap Live GPS for exact location)`
              ) : (
                `এলাকা: ${selectedArea.labelBn} (সঠিক দূরত্বের জন্য লাইভ GPS চালু করুন)`
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={locating}
              onClick={() => startLiveLocation(false)}
              data-testid="emergency-live-location-btn"
              className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold shadow-sm transition active:scale-95 disabled:opacity-60 ${
                liveState
                  ? "bg-emerald-300 text-[#02291E] hover:bg-emerald-200"
                  : "bg-[#C82834] text-white hover:bg-[#B21F2A]"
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
                    ? "Locating..."
                    : "লোকেশন খোঁজা হচ্ছে..."
                  : liveState
                    ? isEn
                      ? "Live Location Active"
                      : "লাইভ লোকেশন সক্রিয়"
                    : isEn
                      ? "Use Live Location"
                      : "লাইভ লোকেশন চালু করুন"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowRadar((r) => !r)}
              data-testid="toggle-radar-btn"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                showRadar
                  ? "border-white bg-white text-[#033F2D]"
                  : "border-white/25 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <Radar className="h-4 w-4" />
              <span>{isEn ? "Radar" : "রাডার"}</span>
            </button>
          </div>
        </div>

        {/* Instant 1-Tap SOS Location Sharing Bar when Live GPS is active */}
        {liveState && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/[0.08] px-3.5 py-2.5 text-xs">
            <span className="font-mono text-[11px] font-semibold text-emerald-100">
              {liveState.coords.lat.toFixed(5)}, {liveState.coords.lng.toFixed(5)}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyPin()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-white/20"
              >
                {pinCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                    <span>{isEn ? "Pin Copied" : "পিন কপি হয়েছে"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{isEn ? "Copy Pin" : "লোকেশন কপি"}</span>
                  </>
                )}
              </button>
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-2.5 py-1 text-[11px] font-extrabold text-[#042411] shadow-2xs transition hover:brightness-105"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>
                  {isEn ? "Share on WhatsApp" : "WhatsApp-এ পাঠান"}
                </span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Ward/Area Selector + Essential Service Tabs */}
      <div className="border-b border-[#E3EFE9] bg-[#F5F9F7] px-4 py-3 sm:px-5">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {AREA_PRESETS.map((area) => {
              const active = !liveState && selectedAreaId === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => {
                    stopGpsRefine();
                    setLiveState(null);
                    setGeoError(null);
                    setSelectedAreaId(area.id);
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                    active
                      ? "bg-[#033F2D] text-white shadow-2xs"
                      : "border border-[#D5E6DD] bg-white text-slate-700 hover:border-[#05513A]"
                  }`}
                >
                  {isEn ? area.labelEn : area.labelBn}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", bn: "শীর্ষ জরুরি (৩ ধরন)", en: "Smart Triage" },
                { id: "police", bn: "থানা", en: "Police" },
                { id: "fire", bn: "ফায়ার", en: "Fire" },
                { id: "hospital", bn: "হাসপাতাল", en: "Hospital" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setKindFilter(f.id);
                  setShowAll(f.id !== "all");
                }}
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

      {/* Optional Interactive Offline-Safe Proximity Radar View */}
      {showRadar && (
        <div
          data-testid="emergency-radar-panel"
          className="border-b border-[#E3EFE9] bg-[#041D15] p-4 text-white sm:p-5"
        >
          <div className="grid items-center gap-5 md:grid-cols-12">
            <div className="flex justify-center md:col-span-5">
              <svg
                viewBox="0 0 240 240"
                className="h-56 w-56 max-w-full select-none"
                role="img"
                aria-label={
                  isEn
                    ? "Compass radar of nearby emergency hubs"
                    : "নিকটবর্তী জরুরি কেন্দ্রের রাডার মানচিত্র"
                }
              >
                <circle
                  cx="120"
                  cy="120"
                  r="102"
                  fill="#062B1F"
                  stroke="#10B981"
                  strokeOpacity="0.25"
                />
                <circle
                  cx="120"
                  cy="120"
                  r="68"
                  fill="none"
                  stroke="#10B981"
                  strokeOpacity="0.2"
                  strokeDasharray="3 3"
                />
                <circle
                  cx="120"
                  cy="120"
                  r="34"
                  fill="none"
                  stroke="#10B981"
                  strokeOpacity="0.25"
                />
                <line
                  x1="120"
                  y1="14"
                  x2="120"
                  y2="226"
                  stroke="#10B981"
                  strokeOpacity="0.15"
                />
                <line
                  x1="14"
                  y1="120"
                  x2="226"
                  y2="120"
                  stroke="#10B981"
                  strokeOpacity="0.15"
                />
                <text
                  x="120"
                  y="13"
                  textAnchor="middle"
                  fill="#A7F3D0"
                  fontSize="9"
                  fontWeight="bold"
                >
                  {isEn ? "N" : "উ"}
                </text>
                <text
                  x="231"
                  y="123"
                  textAnchor="middle"
                  fill="#A7F3D0"
                  fontSize="9"
                  fontWeight="bold"
                >
                  {isEn ? "E" : "পূ"}
                </text>
                <text
                  x="120"
                  y="236"
                  textAnchor="middle"
                  fill="#A7F3D0"
                  fontSize="9"
                  fontWeight="bold"
                >
                  {isEn ? "S" : "দ"}
                </text>
                <text
                  x="9"
                  y="123"
                  textAnchor="middle"
                  fill="#A7F3D0"
                  fontSize="9"
                  fontWeight="bold"
                >
                  {isEn ? "W" : "প"}
                </text>

                {rankedAllHubs.map((hub) => {
                  const ratio = Math.min(1, hub.straightMeters / radarMaxMeters);
                  const r = 14 + ratio * 84;
                  const rad = ((hub.bearingDeg - 90) * Math.PI) / 180;
                  const cx = 120 + r * Math.cos(rad);
                  const cy = 120 + r * Math.sin(rad);
                  const meta = kindBadgeMeta(hub.kind);
                  const isSel = activeRadarHub?.id === hub.id;
                  return (
                    <g
                      key={hub.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedRadarHubId(hub.id)}
                    >
                      {isSel && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r="10"
                          fill="none"
                          stroke="#FDE68A"
                          strokeWidth="1.5"
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSel ? "6" : "4.5"}
                        fill={meta.dotColor}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}

                {/* User center marker */}
                <circle
                  cx="120"
                  cy="120"
                  r="6"
                  fill="#34D399"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              </svg>
            </div>

            {activeRadarHub && (
              <div className="space-y-3 rounded-2xl border border-white/15 bg-white/[0.06] p-4 md:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 font-bold text-emerald-200">
                    {kindBadgeMeta(activeRadarHub.kind).label}
                  </span>
                  <span className="font-mono font-bold text-amber-300">
                    {isEn ? activeRadarHub.dirEn : activeRadarHub.dirBn} •{" "}
                    {formatDistanceLabel(activeRadarHub.roadMeters, isEn)}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-white">
                  {isEn ? activeRadarHub.nameEn : activeRadarHub.nameBn}
                </h3>
                <p className="text-xs text-emerald-100/80">
                  {isEn ? activeRadarHub.addressEn : activeRadarHub.addressBn}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-emerald-200/90">
                  <span className="inline-flex items-center gap-1">
                    <Car className="h-3.5 w-3.5" />
                    {isEn
                      ? `~${formatEtaLabel(activeRadarHub.driveMinutes, true)} drive`
                      : `গাড়িতে ~${formatEtaLabel(activeRadarHub.driveMinutes, false)}`}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Footprints className="h-3.5 w-3.5" />
                    {isEn
                      ? `~${formatEtaLabel(activeRadarHub.walkMinutes, true)} walk`
                      : `হাঁটায় ~${formatEtaLabel(activeRadarHub.walkMinutes, false)}`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={cleanTel(activeRadarHub.phone)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-black text-[#022319]"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    <span>{activeRadarHub.phone}</span>
                  </a>
                  <a
                    href={directionsUrl(activeRadarHub)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <Navigation className="h-3.5 w-3.5 text-amber-300" />
                    <span>
                      {isEn ? "Open Route" : "Google Maps রুট"}
                    </span>
                  </a>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-[10px] text-emerald-200/80">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {isEn ? "Police" : "থানা"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-orange-600" />
                    {isEn ? "Fire" : "ফায়ার"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-rose-600" />
                    {isEn ? "Hospital" : "হাসপাতাল"}
                  </span>
                  <span className="text-white/60">
                    ({isEn ? "Tap dots on radar" : "রাডার বিন্দুতে ক্লিক করুন"})
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Ranked Nearby Hubs Grid */}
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
                      ~{formatDistanceLabel(hub.roadMeters, isEn)}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-sm font-extrabold leading-snug text-[#0D1B16] sm:text-[15px]">
                    {isEn ? hub.nameEn : hub.nameBn}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {isEn ? hub.addressEn : hub.addressBn}
                  </p>

                  {/* Compass Direction + Drive/Walk ETA Strip */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-600">
                    <span className="inline-flex items-center gap-1 text-[#044532]">
                      <Compass className="h-3 w-3 text-[#05513A]" />
                      <span>{isEn ? hub.dirEn : hub.dirBn}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Car className="h-3 w-3 text-slate-400" />
                      <span>~{formatEtaLabel(hub.driveMinutes, isEn)}</span>
                    </span>
                    {hub.walkMinutes <= 35 && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Footprints className="h-3 w-3 text-slate-400" />
                        <span>~{formatEtaLabel(hub.walkMinutes, isEn)}</span>
                      </span>
                    )}
                  </div>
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
                    title={
                      isEn ? "Directions in Google Maps" : "Google Maps-এ পথ দেখুন"
                    }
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

        {/* Expand Full List + 1-Tap Google Maps Live Nearby Search Chips */}
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          {kindFilter === "all" ? (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#05513A] hover:underline"
            >
              {showAll ? (
                <>
                  <ChevronUp className="h-4 w-4" />
                  <span>
                    {isEn ? "Show Smart Triage (3 types)" : "শুধু শীর্ষ ৩ ধরন দেখান"}
                  </span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" />
                  <span>
                    {isEn
                      ? `Show all ${rankedAllHubs.length} centers`
                      : `সবগুলো (${toBengaliDigits(rankedAllHubs.length)}টি) কেন্দ্র দেখুন`}
                  </span>
                </>
              )}
            </button>
          ) : (
            <span className="text-xs font-semibold text-slate-500">
              {isEn
                ? `${visibleHubs.length} verified centers`
                : `মোট ${toBengaliDigits(visibleHubs.length)}টি যাচাইকৃত কেন্দ্র`}
            </span>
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
