import React from "react";
import { getTickerMessages } from "@/lib/data/public-queries";
import { TickerBarClient } from "@/components/home/TickerBarClient";

export async function AnnouncementTicker() {
  const { data, isConfigured } = await getTickerMessages();
  return <TickerBarClient messages={data} isConfigured={isConfigured} />;
}
