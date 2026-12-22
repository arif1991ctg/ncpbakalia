import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession, isSuperAdmin } from "@/lib/data/admin-auth";
import {
  getVoterSupabaseClient,
  getVoterSupabaseConfig,
  normalizeGenderFilter,
  normalizeVoterNoInput,
  normalizeWardFilter,
  sanitizeSearchText,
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
  if (!session || !isSuperAdmin(session.profile)) {
    return NextResponse.json(
      { ok: false, message: "শুধুমাত্র সুপার এডমিন ভোটার তালিকা অনুসন্ধান করতে পারবেন।" },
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
  const qRaw = sanitizeSearchText(sp.get("q") ?? "");
  const voterNo = normalizeVoterNoInput(sp.get("voterNo") ?? "");
  const name = sanitizeSearchText(sp.get("name") ?? "");
  const father = sanitizeSearchText(sp.get("father") ?? "");
  const mother = sanitizeSearchText(sp.get("mother") ?? "");
  const address = sanitizeSearchText(sp.get("address") ?? "");
  const areaNo = (sp.get("areaNo") ?? "").replace(/\D/g, "").slice(0, 12);
  const ward = normalizeWardFilter(sp.get("ward"));
  const gender = normalizeGenderFilter(sp.get("gender"));
  const pageRaw = Number(sp.get("page") ?? "1");
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.min(MAX_PAGE, Math.floor(pageRaw)) : 1;

  const hasCriteria = Boolean(
    qRaw || voterNo || name || father || mother || address || areaNo || ward || gender
  );
  if (!hasCriteria) {
    return NextResponse.json({
      ok: true,
      rows: [],
      total: 0,
      page: 1,
      pageSize: PAGE_SIZE,
      message: "ভোটার আইডি, নাম, পিতা, মাতা, ঠিকানা অথবা ওয়ার্ড লিখুন।",
    });
  }

  // Prevent overly broad full-table scans when only 1 char is entered without ward
  const longestText = Math.max(
    qRaw.length,
    voterNo.length,
    name.length,
    father.length,
    mother.length,
    address.length
  );
  if (!ward && !areaNo && longestText > 0 && longestText < 2) {
    return NextResponse.json(
      { ok: false, message: "কমপক্ষে ২টি অক্ষর বা সংখ্যা লিখে সার্চ করুন।" },
      { status: 400 }
    );
  }

  let query = supabase
    .from("voters")
    .select(
      "id,ward,area_no,area_name,gender,serial_no,voter_no,name_bn,father_bn,mother_bn,occupation_bn,dob,address_bn",
      { count: "exact" }
    );

  if (ward !== null) {
    query = query.eq("ward", ward);
  }
  if (gender) {
    query = query.eq("gender", gender);
  }
  if (areaNo) {
    query = query.eq("area_no", areaNo);
  }
  if (voterNo) {
    query = voterNo.length >= 10
      ? query.eq("voter_no", voterNo)
      : query.ilike("voter_no", `%${voterNo}%`);
  }
  if (name) {
    for (const token of name.split(" ").filter(Boolean).slice(0, 4)) {
      query = query.ilike("name_bn", `%${token}%`);
    }
  }
  if (father) {
    for (const token of father.split(" ").filter(Boolean).slice(0, 4)) {
      query = query.ilike("father_bn", `%${token}%`);
    }
  }
  if (mother) {
    for (const token of mother.split(" ").filter(Boolean).slice(0, 4)) {
      query = query.ilike("mother_bn", `%${token}%`);
    }
  }
  if (address) {
    for (const token of address.split(" ").filter(Boolean).slice(0, 5)) {
      query = query.ilike("address_bn", `%${token}%`);
    }
  }
  if (qRaw) {
    const qDigitsOnly = qRaw.replace(/\D/g, "");
    if (/^\d{4,20}$/.test(qRaw)) {
      query = qRaw.length >= 10
        ? query.eq("voter_no", qRaw)
        : query.ilike("voter_no", `%${qRaw}%`);
    } else if (qDigitsOnly.length >= 10 && qRaw.length <= 24) {
      query = query.eq("voter_no", qDigitsOnly);
    } else {
      for (const token of qRaw.split(" ").filter(Boolean).slice(0, 5)) {
        query = query.ilike("search_text", `%${token}%`);
      }
    }
  }

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  query = query.order("ward", { ascending: true }).order("area_no", { ascending: true }).order("serial_no", { ascending: true }).range(from, to);

  const { data, count, error } = await query;
  if (error) {
    return NextResponse.json(
      { ok: false, message: "অনুসন্ধানে সাময়িক ত্রুটি হয়েছে। আরও নির্দিষ্ট শব্দ দিয়ে চেষ্টা করুন।" },
      { status: 500 }
    );
  }

  const summaryParts = [
    qRaw && `q=${qRaw}`,
    voterNo && `id=${voterNo}`,
    name && `name=${name}`,
    father && `father=${father}`,
    mother && `mother=${mother}`,
    address && `addr=${address}`,
    areaNo && `area=${areaNo}`,
    gender && `gender=${gender}`,
  ].filter(Boolean);

  // Fire-and-forget audit log for Super Admin accountability
  void supabase
    .from("voter_lookup_audit")
    .insert({
      admin_user_id: session.userId,
      admin_name: session.profile.full_name,
      query_summary: summaryParts.join(" | ").slice(0, 240) || `ward=${ward}`,
      ward_filter: ward,
      result_count: count ?? 0,
    })
    .then(() => {});

  return NextResponse.json({
    ok: true,
    rows: data ?? [],
    total: count ?? 0,
    page,
    pageSize: PAGE_SIZE,
  });
}
