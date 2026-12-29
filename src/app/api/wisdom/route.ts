import { NextResponse } from "next/server";
import {
  getDailyWisdomForDate,
  getDhakaDateKey,
} from "@/lib/wisdom/daily-wisdom";

export async function GET() {
  try {
    const dateKey = getDhakaDateKey();
    const bundle = await getDailyWisdomForDate(dateKey);
    return NextResponse.json(bundle, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "দৈনিক বাণী লোড করতে সমস্যা হয়েছে।" },
      { status: 500 }
    );
  }
}
