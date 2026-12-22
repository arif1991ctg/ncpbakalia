import { NextResponse, type NextRequest } from "next/server";
import { canAccessVoterList, getAdminSession } from "@/lib/data/admin-auth";
import {
  buildSmartVoterQuery,
  getVoterSupabaseClient,
  getVoterSupabaseConfig,
  runSmartVoterSearch,
} from "@/lib/supabase/voters";

const PAGE_SIZE = 25;
const MAX_PAGE = 20;

export async function GET(request: NextRequest) {
  const { session, isConfigured } = await getAdminSession();
  if (!isConfigured) {
    return NextResponse.json(
      { ok: false, message: "অ্যাডমিন সার্ভার কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }
  if (!session || !canAccessVoterList(session.profile)) {
    return NextResponse.json(
      { ok: false, message: "ভোটার তালিকা অনুসন্ধানের অনুমতি নেই।" },
      { status: 403 }
    );
  }

  if (!getVoterSupabaseConfig().isConfigured) {
    return NextResponse.json(
      {
        ok: false,
        message: "Supabase ভোটার ডাটাবেস সংযুক্ত হয়নি (SUPABASE_URL ও SUPABASE_SERVICE_ROLE_KEY সেট করুন)।",
      },
      { status: 503 }
    );
  }

  const supabase = getVoterSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, message: "ডাটাবেস সংযোগ উপলব্ধ নয়।" },
      { status: 503 }
    );
  }

  const sp = request.nextUrl.searchParams;
  const parsed = buildSmartVoterQuery({
    q: sp.get("q"),
    voterNo: sp.get("voterNo"),
    name: sp.get("name"),
    father: sp.get("father"),
    mother: sp.get("mother"),
    address: sp.get("address"),
    dob: sp.get("dob"),
    ward: sp.get("ward"),
    gender: sp.get("gender"),
    areaNo: sp.get("areaNo"),
    mode: sp.get("mode"),
  });

  if (parsed.dobInvalid && !parsed.hasTextOrId && !parsed.ward && !parsed.areaNo && !parsed.gender) {
    return NextResponse.json(
      {
        ok: false,
        message: "জন্মতারিখ সঠিক ফরম্যাটে লিখুন (যেমন: ১৫/০৬/১৯৮৭ বা শুধু সাল ১৯৮৭)।",
      },
      { status: 400 }
    );
  }

  const pageRaw = Number(sp.get("page") ?? "1");
  const page =
    Number.isFinite(pageRaw) && pageRaw >= 1
      ? Math.min(MAX_PAGE, Math.floor(pageRaw))
      : 1;

  if (!parsed.hasAnyCriteria) {
    return NextResponse.json({
      ok: true,
      rows: [],
      total: 0,
      page: 1,
      pageSize: PAGE_SIZE,
      mode: parsed.mode,
      elapsedMs: 0,
      parsedSummary: {
        nameTokens: [],
        fatherTokens: [],
        motherTokens: [],
        addressTokens: [],
        qTokens: [],
        voterNo: "",
        dobLabel: "",
        ignoredHonorifics: [],
      },
      message: "ভোটার আইডি, নাম, পিতা, মাতা, জন্মতারিখ, ঠিকানা অথবা ওয়ার্ড লিখুন।",
    });
  }

  const longestText = Math.max(
    parsed.voterNo.length,
    ...parsed.qTokens.map((t) => t.length),
    ...parsed.nameTokens.map((t) => t.length),
    ...parsed.fatherTokens.map((t) => t.length),
    ...parsed.motherTokens.map((t) => t.length),
    ...parsed.addressTokens.map((t) => t.length),
    0
  );

  if (!parsed.ward && !parsed.areaNo && !parsed.gender && !parsed.dob && longestText < 2) {
    return NextResponse.json(
      { ok: false, message: "কমপক্ষে ২টি অক্ষর বা সংখ্যা লিখে সার্চ করুন।" },
      { status: 400 }
    );
  }

  const startedAt = Date.now();
  const offset = (page - 1) * PAGE_SIZE;
  const { rows, total, error } = await runSmartVoterSearch(supabase, parsed, {
    limit: PAGE_SIZE,
    offset,
  });
  const elapsedMs = Date.now() - startedAt;

  if (error) {
    return NextResponse.json(
      { ok: false, message: "অনুসন্ধানে সাময়িক ত্রুটি হয়েছে। আবার চেষ্টা করুন।" },
      { status: 500 }
    );
  }

  const summaryParts = [
    `mode=${parsed.mode}`,
    parsed.voterNo && `id=${parsed.voterNo}`,
    parsed.nameTokens.length > 0 && `name=${parsed.nameTokens.join(" ")}`,
    parsed.fatherTokens.length > 0 && `father=${parsed.fatherTokens.join(" ")}`,
    parsed.motherTokens.length > 0 && `mother=${parsed.motherTokens.join(" ")}`,
    parsed.addressTokens.length > 0 && `addr=${parsed.addressTokens.join(" ")}`,
    parsed.dob && `dob=${parsed.dob.display}`,
    parsed.qTokens.length > 0 && `q=${parsed.qTokens.join(" ")}`,
    parsed.areaNo && `area=${parsed.areaNo}`,
    parsed.gender && `gender=${parsed.gender}`,
  ].filter(Boolean);

  // Fire-and-forget audit log for Super Admin accountability
  void supabase
    .from("voter_lookup_audit")
    .insert({
      admin_user_id: session.userId,
      admin_name: session.profile.full_name,
      query_summary: summaryParts.join(" | ").slice(0, 240) || `ward=${parsed.ward}`,
      ward_filter: parsed.ward,
      result_count: total,
    })
    .then(() => {});

  return NextResponse.json({
    ok: true,
    rows,
    total,
    page,
    pageSize: PAGE_SIZE,
    mode: parsed.mode,
    elapsedMs,
    parsedSummary: {
      nameTokens: parsed.nameTokens,
      fatherTokens: parsed.fatherTokens,
      motherTokens: parsed.motherTokens,
      addressTokens: parsed.addressTokens,
      qTokens: parsed.qTokens,
      voterNo: parsed.voterNo,
      dobLabel: parsed.dob?.display ?? "",
      ignoredHonorifics: parsed.ignoredHonorifics,
    },
  });
}
