import React from "react";
import { getSiteSettings } from "@/lib/data/public-queries";
import { SiteHeader } from "@/components/layout/SiteHeader";

export async function HeaderWithSettings() {
  const { data } = await getSiteSettings();
  const email = data?.email || "ncpbakalia@gmail.com";
  const locationLabel = data
    ? `${data.committee_name_bn}, ${data.location_bn}`
    : "বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর";

  return (
    <SiteHeader
      email={email}
      locationLabel={locationLabel}
    />
  );
}
