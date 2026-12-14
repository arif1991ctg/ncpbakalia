import React from "react";
import { getSiteSettings } from "@/lib/data/public-queries";
import { formatBengaliDate } from "@/lib/utils/bengali";
import { SiteHeader } from "@/components/layout/SiteHeader";

export async function HeaderWithSettings() {
  const { data } = await getSiteSettings();
  const email = data?.email || "ncpbakalia@gmail.com";
  const locationLabel = data
    ? `${data.committee_name_bn}, ${data.location_bn}`
    : "বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর";
  const todayBn = formatBengaliDate(new Date(), { includeWeekday: true });

  return (
    <SiteHeader
      email={email}
      locationLabel={locationLabel}
      todayLabel={todayBn}
    />
  );
}
