import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession, isSuperAdmin } from "@/lib/data/admin-auth";
import {
  normalizeEcAreaName,
  type VoterMatchCandidate,
} from "@/lib/membership/voter-match";
import {
  getVoterSupabaseClient,
  getVoterSupabaseConfig,
  normalizeVoterNoInput,
  type VoterRecordRow,
} from "@/lib/supabase/voters";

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
      { ok: false, message: "শুধুমাত্র সুপার এডমিন এই সুবিধা ব্যবহার করতে পারবেন।" },
      { status: 403 }
    );
  }

  if (!getVoterSupabaseConfig().isConfigured) {
    return NextResponse.json(
      { ok: false, message: "Supabase ভোটার ডাটাবেস সংযুক্ত হয়নি।" },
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

  const rawVoterNo = request.nextUrl.searchParams.get("voterNo") ?? "";
  const voterNo = normalizeVoterNoInput(rawVoterNo);
  if (voterNo.length < 6) {
    return NextResponse.json(
      {
        ok: false,
        message: "সঠিক ভোটার নম্বরের কমপক্ষে ৬টি সংখ্যা লিখুন (বাংলা বা ইংরেজি)।",
      },
      { status: 400 }
    );
  }

  let query = supabase
    .from("voters")
    .select(
      "id,ward,area_no,area_name,gender,serial_no,voter_no,name_bn,father_bn,mother_bn,occupation_bn,dob,address_bn"
    );

  if (voterNo.length >= 10) {
    query = query.eq("voter_no", voterNo).limit(5);
  } else {
    query = query.ilike("voter_no", `%${voterNo}%`).limit(5);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { ok: false, message: "ভোটার তথ্য খুঁজতে সমস্যা হয়েছে।" },
      { status: 500 }
    );
  }

  const rows = (data ?? []) as VoterRecordRow[];
  const candidates: VoterMatchCandidate[] = rows.map((r) => ({
    id: r.id,
    voterNo: r.voter_no,
    nameBn: r.name_bn,
    fatherBn: r.father_bn,
    motherBn: r.mother_bn,
    dob: r.dob,
    ward: r.ward,
    areaName: normalizeEcAreaName(r.area_name),
    addressBn: r.address_bn,
    occupationBn: r.occupation_bn,
    confidence: voterNo === r.voter_no ? 100 : 85,
    nameMatched: true,
    fatherMatched: true,
    dobMatched: true,
    wardMatched: true,
  }));

  void supabase
    .from("voter_lookup_audit")
    .insert({
      admin_user_id: session.userId,
      admin_name: session.profile.full_name,
      query_summary: `by-no=${voterNo}`,
      ward_filter: candidates[0]?.ward ?? null,
      result_count: candidates.length,
    })
    .then(() => {});

  return NextResponse.json({
    ok: true,
    candidates,
  });
}
