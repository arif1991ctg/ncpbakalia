import { NextResponse, type NextRequest } from "next/server";
import {
  canAccessVoterList,
  canManageMembership,
  getAdminSession,
} from "@/lib/data/admin-auth";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import { calculateAgeFromDob } from "@/lib/membership/validation";
import {
  evaluateApplicantVoterCandidates,
  hasBengaliScript,
  type ApplicantVoterMatchSummary,
} from "@/lib/membership/voter-match";
import {
  buildSmartVoterQuery,
  getVoterSupabaseClient,
  getVoterSupabaseConfig,
  runSmartVoterSearch,
} from "@/lib/supabase/voters";
import type { MembershipApplication } from "@/types/database";

const MAX_ITEMS_PER_BATCH = 60;
const CONCURRENCY = 6;

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  async function next() {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx]);
    }
  }

  const runners = Array.from(
    { length: Math.min(limit, items.length) },
    () => next()
  );
  await Promise.all(runners);
  return results;
}

export async function POST(request: NextRequest) {
  const { session, isConfigured: authReady } = await getAdminSession();
  if (!authReady || !getFirebaseAdminConfig().isConfigured) {
    return NextResponse.json(
      { ok: false, message: "সার্ভার কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }
  if (
    !session ||
    !canAccessVoterList(session.profile) ||
    !canManageMembership(session.profile)
  ) {
    return NextResponse.json(
      { ok: false, message: "ভোটার তালিকা ও সদস্য আবেদন যাচাইয়ের অনুমতি নেই।" },
      { status: 403 }
    );
  }

  if (!getVoterSupabaseConfig().isConfigured) {
    return NextResponse.json({
      ok: true,
      configured: false,
      matches: {} as Record<string, ApplicantVoterMatchSummary>,
    });
  }

  const supabase = getVoterSupabaseClient();
  const db = getAdminFirestore();
  if (!supabase || !db) {
    return NextResponse.json(
      { ok: false, message: "ডাটাবেস সংযোগ উপলব্ধ নয়।" },
      { status: 503 }
    );
  }

  let requestedIds: string[] = [];
  try {
    const body = (await request.json().catch(() => null)) as {
      docIds?: unknown;
    } | null;
    if (Array.isArray(body?.docIds)) {
      requestedIds = body.docIds
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .map((x) => x.trim())
        .slice(0, MAX_ITEMS_PER_BATCH);
    }
  } catch {
    requestedIds = [];
  }

  // Load requested or active non-deleted applications directly from trusted Firestore
  let apps: Array<{ id: string } & Partial<MembershipApplication>> = [];
  if (requestedIds.length > 0) {
    const snaps = await Promise.all(
      requestedIds.map((id) => db.collection("membership_applications").doc(id).get())
    );
    apps = snaps
      .filter((s) => s.exists)
      .map((s) => ({
        id: s.id,
        ...(s.data() as Partial<MembershipApplication>),
      }));
  } else {
    const snap = await db.collection("membership_applications").get();
    apps = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Partial<MembershipApplication>) }))
      .filter((a) => !a.is_deleted)
      .slice(0, MAX_ITEMS_PER_BATCH);
  }

  const entries = await mapWithConcurrency(apps, CONCURRENCY, async (app) => {
    const docId = app.id;
    const age = app.date_of_birth
      ? calculateAgeFromDob(app.date_of_birth)
      : app.age_at_submission ?? null;

    if (age !== null && age < 18) {
      const under18Summary: ApplicantVoterMatchSummary = {
        status: "under_18",
        confidence: 0,
        candidateCount: 0,
        nameMatched: false,
        fatherMatched: false,
        dobMatched: false,
        wardMatched: false,
        nonBengaliInput: false,
        bestCandidate: null,
      };
      return [docId, under18Summary] as const;
    }

    const fullName = app.full_name ?? "";
    const fatherName = app.father_name ?? "";
    const motherName = app.mother_name ?? "";

    if (!hasBengaliScript(fullName)) {
      const nonBnSummary: ApplicantVoterMatchSummary = {
        status: "none",
        confidence: 0,
        candidateCount: 0,
        nameMatched: false,
        fatherMatched: false,
        dobMatched: false,
        wardMatched: false,
        nonBengaliInput: true,
        bestCandidate: null,
      };
      return [docId, nonBnSummary] as const;
    }

    // Build smart query (intentionally leave ward unrestricted in RPC so ward transfers still match,
    // while evaluateApplicantVoterCandidates boosts same-ward matches!)
    const parsed = buildSmartVoterQuery({
      name: fullName,
      father: fatherName || undefined,
      mother: motherName || undefined,
      mode: "smart",
    });

    if (parsed.nameTokens.length === 0) {
      const emptySummary: ApplicantVoterMatchSummary = {
        status: "none",
        confidence: 0,
        candidateCount: 0,
        nameMatched: false,
        fatherMatched: false,
        dobMatched: false,
        wardMatched: false,
        nonBengaliInput: false,
        bestCandidate: null,
      };
      return [docId, emptySummary] as const;
    }

    // 2 fast lookups when applicant belongs to a known ward & father is present:
    // keep RPC focused on name+father without hard ward cut-off
    const { rows } = await runSmartVoterSearch(supabase, parsed, {
      limit: 15,
      offset: 0,
    });

    const wardDigits = (app.ward ?? "").replace(/\D/g, "");
    const applicantWard = wardDigits ? Number(wardDigits) : null;

    const evaluated = evaluateApplicantVoterCandidates({
      nameTokens: parsed.nameTokens,
      fatherTokens: parsed.fatherTokens,
      motherTokens: parsed.motherTokens,
      dateOfBirth: app.date_of_birth ?? "",
      applicantWard:
        applicantWard === 17 ||
        applicantWard === 18 ||
        applicantWard === 19 ||
        applicantWard === 35
          ? applicantWard
          : null,
      candidates: rows,
    });

    return [
      docId,
      {
        ...evaluated,
        nonBengaliInput: false,
      } satisfies ApplicantVoterMatchSummary,
    ] as const;
  });

  const matches: Record<string, ApplicantVoterMatchSummary> = {};
  for (const [docId, summary] of entries) {
    matches[docId] = summary;
  }

  return NextResponse.json({
    ok: true,
    configured: true,
    checkedCount: entries.length,
    matches,
  });
}
