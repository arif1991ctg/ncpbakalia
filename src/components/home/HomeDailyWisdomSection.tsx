import React from "react";
import { getInitialDailyWisdomCached } from "@/lib/wisdom/daily-wisdom";
import { DailyWisdomBanner } from "@/components/home/DailyWisdomBanner";

export async function HomeDailyWisdomSection() {
  const initialBundle = await getInitialDailyWisdomCached();
  return <DailyWisdomBanner initialBundle={initialBundle} />;
}
