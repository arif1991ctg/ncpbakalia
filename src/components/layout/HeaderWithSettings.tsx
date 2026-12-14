import React from "react";
import { getSiteSettings } from "@/lib/data/public-queries";
import { getAdminSession, getRoleLabelBn } from "@/lib/data/admin-auth";
import { formatBengaliDate } from "@/lib/utils/bengali";
import { SiteHeader } from "@/components/layout/SiteHeader";

export async function HeaderWithSettings() {
  const [{ data }, authRes] = await Promise.all([
    getSiteSettings(),
    getAdminSession(),
  ]);

  const email = data?.email || "ncpbakalia@gmail.com";
  const locationLabel = data
    ? `${data.committee_name_bn}, ${data.location_bn}`
    : "বাকলিয়া থানা কমিটি, চট্টগ্রাম মহানগর";
  const todayBn = formatBengaliDate(new Date(), { includeWeekday: true });

  const profile = authRes.session?.profile;
  const currentUser = profile
    ? {
        fullName: profile.full_name,
        designation: profile.designation || getRoleLabelBn(profile.role),
        photoUrl: profile.photo_url ?? null,
      }
    : null;

  return (
    <SiteHeader
      email={email}
      locationLabel={locationLabel}
      todayLabel={todayBn}
      currentUser={currentUser}
    />
  );
}
