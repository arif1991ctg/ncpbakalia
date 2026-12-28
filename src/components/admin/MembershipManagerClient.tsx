"use client";

import React, { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Filter,
  History,
  IdCard,
  Loader2,
  Lock,
  MessageCircle,
  Phone,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  SearchCheck,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  User,
  X,
} from "lucide-react";
import {
  applyVoterDetailsToMembershipAction,
  deleteMembershipApplicationAction,
  logMembershipExportAction,
  restoreMembershipApplicationAction,
  revealApplicantIdentityAction,
  rollbackVoterSyncAction,
  updateMembershipApplicationAction,
} from "@/app/actions/membership-admin";
import { downloadMembershipDossierFile } from "@/lib/membership/export-file";
import {
  buildMemberWhatsAppCongrats,
  ecDobToIsoDate,
  type ApplicantVoterMatchSummary,
  type VoterMatchCandidate,
} from "@/lib/membership/voter-match";
import {
  getInterestLabelBn,
  getProfessionLabelBn,
  getWardLabelBn,
  MEMBERSHIP_STATUS_META,
  MEMBERSHIP_WARD_OPTIONS,
  sanitizeCsvCell,
} from "@/lib/membership/validation";
import { DEFAULT_SITE_URL } from "@/lib/seo/site";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import {
  NcpCardModal,
  type AdminCardSubject,
} from "@/components/admin/NcpCardModal";
import type {
  MembershipApplication,
  MembershipAuditLog,
  MembershipStatus,
} from "@/types/database";

const STATUS_KEYS: ReadonlyArray<MembershipStatus> = [
  "pending",
  "under_review",
  "approved",
  "rejected",
];

function VoterMatchPill({
  summary,
  loading,
  ecVerified,
  ecVoterNo,
}: {
  summary?: ApplicantVoterMatchSummary;
  loading: boolean;
  ecVerified?: boolean;
  ecVoterNo?: string | null;
}) {
  if (ecVerified) {
    return (
      <span
        title={ecVoterNo ? `ইসি ভোটার নং: ${ecVoterNo}` : "ইসি ভোটার তালিকা যাচাইকৃত"}
        className="inline-flex items-center gap-1 rounded-full border border-emerald-400 bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-2xs"
      >
        <ShieldCheck className="h-3 w-3" />
        <span>ইসি যুক্ত ✓</span>
      </span>
    );
  }
  if (loading && !summary) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
        <Loader2 className="h-2.5 w-2.5 animate-spin" />
        <span>ভোটার যাচাই...</span>
      </span>
    );
  }
  if (!summary) return null;

  if (summary.status === "verified") {
    return (
      <span
        title={`ইসি তালিকায় নিশ্চিত মিল (${toBengaliDigits(summary.confidence)}%)`}
        className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800"
      >
        <ShieldCheck className="h-3 w-3 text-emerald-600" />
        <span>ভোটার নিশ্চিত</span>
        {summary.dobMatched && (
          <span className="rounded bg-emerald-600 px-1 text-[9px] text-white">
            DOB ✓
          </span>
        )}
      </span>
    );
  }

  if (summary.status === "probable") {
    return (
      <span
        title={`সম্ভাব্য ${toBengaliDigits(summary.candidateCount)}টি মিল (${toBengaliDigits(summary.confidence)}%)`}
        className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-800"
      >
        <Sparkles className="h-2.5 w-2.5 text-sky-600" />
        <span>
          সম্ভাব্য মিল ({toBengaliDigits(summary.confidence)}%)
        </span>
      </span>
    );
  }

  if (summary.status === "under_18") {
    return (
      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
        ১৮ বছরের নিচে
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
      {summary.nonBengaliInput ? "বাংলা নাম নেই" : "তালিকায় মেলেনি"}
    </span>
  );
}

export function MembershipManagerClient({
  applications,
  auditLogs,
  canViewSensitive,
  isSuperAdmin,
  canUseVoterList = isSuperAdmin,
  pendingDeleteIds = [],
  initialSelectedId = null,
  initialStatusFilter = "all",
}: {
  applications: MembershipApplication[];
  auditLogs: MembershipAuditLog[];
  canViewSensitive: boolean;
  isSuperAdmin: boolean;
  canUseVoterList?: boolean;
  pendingDeleteIds?: string[];
  initialSelectedId?: string | null;
  initialStatusFilter?: string;
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const initialSelectedApp = initialSelectedId
    ? applications.find((a) => a.id === initialSelectedId) ?? null
    : null;

  const [rows, setRows] = useState<MembershipApplication[]>(applications);
  const [logs, setLogs] = useState<MembershipAuditLog[]>(auditLogs);
  const [requestedDeleteIds, setRequestedDeleteIds] = useState<string[]>(
    pendingDeleteIds
  );
  const [activeTab, setActiveTab] = useState<
    "applications" | "archived" | "audit"
  >(() => (initialSelectedApp?.is_deleted && isSuperAdmin ? "archived" : "applications"));

  const [searchQuery, setSearchQuery] = useState("");
  const [wardFilter, setWardFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter || "all");
  const [voterMatchFilter, setVoterMatchFilter] = useState<string>("all");

  const [voterMatches, setVoterMatches] = useState<
    Record<string, ApplicantVoterMatchSummary>
  >({});
  const [voterMatchesLoading, setVoterMatchesLoading] = useState(false);
  const [voterDbConfigured, setVoterDbConfigured] = useState(true);
  const [copiedWaKey, setCopiedWaKey] = useState<string | null>(null);
  const siteOrigin = DEFAULT_SITE_URL;

  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedApp ? initialSelectedApp.id : null
  );
  const [draftStatus, setDraftStatus] = useState<MembershipStatus>(
    initialSelectedApp?.status ?? "pending"
  );
  const [draftNotes, setDraftNotes] = useState<string>(
    initialSelectedApp?.admin_notes ?? ""
  );
  const [revealedIdentity, setRevealedIdentity] = useState<{
    docId: string;
    type: string;
    number: string;
  } | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [cardSubject, setCardSubject] = useState<AdminCardSubject | null>(null);

  const [ecEnglishNameInput, setEcEnglishNameInput] = useState<string>(() => {
    if (!initialSelectedApp) return "";
    if (initialSelectedApp.full_name_en) return initialSelectedApp.full_name_en;
    return /[A-Za-z]/.test(initialSelectedApp.full_name)
      ? initialSelectedApp.full_name
      : "";
  });
  const [ecAlsoApprove, setEcAlsoApprove] = useState<boolean>(
    () => initialSelectedApp?.status !== "approved"
  );
  const [manualVoterNoInput, setManualVoterNoInput] = useState<string>(
    () => initialSelectedApp?.ec_voter_no ?? ""
  );
  const [manualLookupBusy, setManualLookupBusy] = useState(false);
  const [manualLookupError, setManualLookupError] = useState<string | null>(null);
  const [manualCandidates, setManualCandidates] = useState<VoterMatchCandidate[]>([]);
  const [selectedManualIdx, setSelectedManualIdx] = useState(0);
  const [ecSyncBusy, setEcSyncBusy] = useState(false);
  const [ecRollbackBusyId, setEcRollbackBusyId] = useState<string | null>(null);
  const [confirmEcSync, setConfirmEcSync] = useState<{
    appId: string;
    candidate: VoterMatchCandidate;
  } | null>(null);
  const [ecSyncFeedback, setEcSyncFeedback] = useState<{
    ok: boolean;
    msg: string;
  } | null>(null);

  const openCardModalForApp = (app: MembershipApplication) => {
    const approved = app.status === "approved";
    setCardSubject({
      kind: "applicant",
      defaultStyle: "id_card",
      isApproved: approved,
      person: {
        fullName: app.full_name,
        designation: getInterestLabelBn(app.interested_in),
        unitLabel: getWardLabelBn(app.ward),
        memberId: app.application_id,
        photoUrl: app.photo_url,
        phone: app.mobile,
        email: app.email,
        badgeLabel: approved ? "অনুমোদিত সদস্য" : "সদস্যপদ আবেদনকারী",
        dateLabel: approved
          ? `অনুমোদিত: ${formatBengaliDate(app.reviewed_at || app.updated_at || app.created_at)}`
          : `আবেদন: ${formatBengaliDate(app.created_at)}`,
        qrUrl: `${DEFAULT_SITE_URL}/verify/${encodeURIComponent(app.application_id)}`,
        qrLabel: "স্ক্যান করে যাচাই",
      },
    });
  };

  const [feedback, setFeedback] = useState<{
    ok: boolean;
    msg: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const fetchVoterMatches = useCallback(
    async (targetApps: MembershipApplication[]) => {
      if (!canUseVoterList || targetApps.length === 0) return;
      const prioritized = [...targetApps]
        .filter((a) => !a.is_deleted && !a.ec_verified)
        .sort((a, b) => {
          const rank = (s: MembershipStatus) =>
            s === "pending" ? 0 : s === "under_review" ? 1 : s === "approved" ? 2 : 3;
          return rank(a.status) - rank(b.status);
        })
        .slice(0, 60)
        .map((a) => a.id);

      if (prioritized.length === 0) return;
      setVoterMatchesLoading(true);
      try {
        const res = await fetch("/api/admin/membership/voter-matches", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ docIds: prioritized }),
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          configured?: boolean;
          matches?: Record<string, ApplicantVoterMatchSummary>;
        } | null;
        if (res.ok && json?.ok) {
          if (json.configured === false) {
            setVoterDbConfigured(false);
          } else if (json.matches) {
            setVoterMatches(json.matches);
          }
        }
      } catch {
        // Silent fail so membership table always remains responsive
      } finally {
        setVoterMatchesLoading(false);
      }
    },
    [canUseVoterList]
  );

  useEffect(() => {
    if (!canUseVoterList) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchVoterMatches(applications);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseVoterList]);

  const handleCopyWhatsAppMsg = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWaKey(key);
      window.setTimeout(() => setCopiedWaKey(null), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const stats = useMemo(() => {
    const counts: Record<MembershipStatus | "total" | "deleted", number> = {
      total: 0,
      pending: 0,
      under_review: 0,
      approved: 0,
      rejected: 0,
      deleted: 0,
    };
    for (const r of rows) {
      if (r.is_deleted) {
        counts.deleted += 1;
      } else {
        counts.total += 1;
        if (r.status in counts) counts[r.status] += 1;
      }
    }
    return counts;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const showDeletedOnly = activeTab === "archived" && isSuperAdmin;
    return rows.filter((r) => {
      if (showDeletedOnly ? !r.is_deleted : Boolean(r.is_deleted)) return false;
      if (wardFilter !== "all" && r.ward !== wardFilter) return false;
      if (!showDeletedOnly && statusFilter !== "all" && r.status !== statusFilter) {
        return false;
      }
      if (
        canUseVoterList &&
        !showDeletedOnly &&
        voterMatchFilter !== "all"
      ) {
        if (voterMatchFilter === "verified") {
          const isVerified =
            Boolean(r.ec_verified) || voterMatches[r.id]?.status === "verified";
          if (!isVerified) return false;
        } else {
          if (r.ec_verified) return false;
          const vm = voterMatches[r.id];
          if (!vm || vm.status !== voterMatchFilter) return false;
        }
      }
      if (!q) return true;
      return (
        r.full_name.toLowerCase().includes(q) ||
        (r.full_name_en ?? "").toLowerCase().includes(q) ||
        (r.ec_voter_no ?? "").toLowerCase().includes(q) ||
        r.mobile.toLowerCase().includes(q) ||
        r.mobile_normalized.toLowerCase().includes(q) ||
        r.application_id.toLowerCase().includes(q) ||
        r.area_name.toLowerCase().includes(q)
      );
    });
  }, [
    rows,
    activeTab,
    isSuperAdmin,
    canUseVoterList,
    searchQuery,
    wardFilter,
    statusFilter,
    voterMatchFilter,
    voterMatches,
  ]);

  const selectedApp = useMemo(
    () => rows.find((r) => r.id === selectedId) ?? null,
    [rows, selectedId]
  );

  const selectedAppLogs = useMemo(() => {
    if (!selectedApp) return [];
    return logs.filter(
      (l) =>
        l.application_doc_id === selectedApp.id ||
        l.application_id === selectedApp.application_id
    );
  }, [logs, selectedApp]);

  const openDetailModal = (app: MembershipApplication) => {
    setSelectedId(app.id);
    setDraftStatus(app.status);
    setDraftNotes(app.admin_notes ?? "");
    setRevealedIdentity(null);
    setFeedback(null);
    setEcEnglishNameInput(
      app.full_name_en ||
        (/[A-Za-z]/.test(app.full_name) ? app.full_name : "")
    );
    setEcAlsoApprove(app.status !== "approved");
    setManualVoterNoInput(app.ec_voter_no ?? "");
    setManualLookupError(null);
    setManualCandidates([]);
    setSelectedManualIdx(0);
    setConfirmEcSync(null);
    setEcSyncFeedback(null);
  };

  const handleLookupByVoterNo = async () => {
    if (!canUseVoterList || manualLookupBusy) return;
    const raw = manualVoterNoInput.trim();
    if (!raw) {
      setManualLookupError("ভোটার নম্বর লিখুন (বাংলা বা ইংরেজি)।");
      return;
    }
    setManualLookupBusy(true);
    setManualLookupError(null);
    setEcSyncFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/voters/by-no?voterNo=${encodeURIComponent(raw)}`
      );
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
        candidates?: VoterMatchCandidate[];
      } | null;
      if (!res.ok || !json?.ok) {
        setManualLookupError(json?.message || "ভোটার নম্বর খুঁজে পাওয়া যায়নি।");
        setManualCandidates([]);
        return;
      }
      const list = json.candidates ?? [];
      if (list.length === 0) {
        setManualLookupError(
          "এই ভোটার নম্বরে বাকলিয়া তালিকায় কোনো তথ্য পাওয়া যায়নি।"
        );
        setManualCandidates([]);
        return;
      }
      setManualCandidates(list);
      setSelectedManualIdx(0);
    } catch {
      setManualLookupError("সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।");
      setManualCandidates([]);
    } finally {
      setManualLookupBusy(false);
    }
  };

  const handleApplyVoterToMember = async (
    app: MembershipApplication,
    candidate: VoterMatchCandidate
  ) => {
    if (!isSuperAdmin || ecSyncBusy) return;
    setEcSyncBusy(true);
    setEcSyncFeedback(null);
    try {
      const res = await applyVoterDetailsToMembershipAction({
        docId: app.id,
        voterId: candidate.id,
        voterNo: candidate.voterNo,
        fullNameEn: ecEnglishNameInput,
        alsoApprove: ecAlsoApprove,
      });

      if (!res.success || !res.updatedFields) {
        setEcSyncFeedback({
          ok: false,
          msg: res.message || "ভোটার তথ্য যোগ করা যায়নি।",
        });
        return;
      }

      const patch = res.updatedFields;
      const nowIso = new Date().toISOString();
      setRows((prev) =>
        prev.map((item) =>
          item.id === app.id ? { ...item, ...patch } : item
        )
      );
      if (patch.status) {
        setDraftStatus(patch.status);
      }
      setManualVoterNoInput(candidate.voterNo);
      setVoterMatches((prev) => ({
        ...prev,
        [app.id]: {
          status: "verified",
          confidence: 100,
          candidateCount: 1,
          nameMatched: true,
          fatherMatched: true,
          dobMatched: true,
          wardMatched: true,
          nonBengaliInput: false,
          bestCandidate: candidate,
        },
      }));
      setLogs((prev) => [
        {
          id: `local-${Date.now()}`,
          application_doc_id: app.id,
          application_id: app.application_id,
          action: ecAlsoApprove ? "status_updated" : "ec_synced",
          from_status: app.status,
          to_status: patch.status ?? app.status,
          details: `ইসি ভোটার (নং: ${candidate.voterNo}) থেকে সঠিক তথ্য যুক্ত হয়েছে${
            ecEnglishNameInput.trim()
              ? ` • ইংরেজি: ${ecEnglishNameInput.trim()}`
              : ""
          }`,
          actor_id: "current",
          actor_name: "সুপার এডমিন",
          actor_role: "super_admin",
          created_at: nowIso,
        },
        ...prev,
      ]);
      setEcSyncFeedback({ ok: true, msg: res.message });
      setConfirmEcSync(null);
    } finally {
      setEcSyncBusy(false);
    }
  };

  const handleRollbackVoterSync = async (app: MembershipApplication) => {
    if (!isSuperAdmin || ecRollbackBusyId) return;
    setEcRollbackBusyId(app.id);
    setEcSyncFeedback(null);
    setFeedback(null);
    setConfirmEcSync(null);
    try {
      const res = await rollbackVoterSyncAction(app.id);
      if (!res.success || !res.restoredFields) {
        const errMsg = res.message || "রোলব্যাক করা যায়নি।";
        setEcSyncFeedback({ ok: false, msg: errMsg });
        setFeedback({ ok: false, msg: errMsg });
        return;
      }

      const restored = res.restoredFields;
      const nowIso = new Date().toISOString();
      const updatedApp = { ...app, ...restored };
      setRows((prev) =>
        prev.map((item) => (item.id === app.id ? updatedApp : item))
      );
      if (selectedId === app.id) {
        if (restored.status) setDraftStatus(restored.status);
        setEcEnglishNameInput(
          restored.full_name_en ||
            (restored.full_name && /[A-Za-z]/.test(restored.full_name)
              ? restored.full_name
              : "")
        );
        setEcAlsoApprove(restored.status !== "approved");
        setManualVoterNoInput("");
        setManualCandidates([]);
      }
      setLogs((prev) => [
        {
          id: `local-${Date.now()}`,
          application_doc_id: app.id,
          application_id: app.application_id,
          action: "ec_rollback",
          from_status: app.status,
          to_status: restored.status ?? app.status,
          details: `ইসি ভোটার তথ্য রোলব্যাক করে পূর্বের আবেদন তথ্য ফিরিয়ে আনা হয়েছে`,
          actor_id: "current",
          actor_name: "সুপার এডমিন",
          actor_role: "super_admin",
          created_at: nowIso,
        },
        ...prev,
      ]);
      setEcSyncFeedback({ ok: true, msg: res.message });
      setFeedback({ ok: true, msg: `${app.application_id}: ${res.message}` });
      void fetchVoterMatches([updatedApp]);
    } finally {
      setEcRollbackBusyId(null);
    }
  };

  const handleSaveReview = () => {
    if (!selectedApp) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await updateMembershipApplicationAction({
        docId: selectedApp.id,
        status: draftStatus,
        adminNotes: draftNotes,
      });

      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        const now = new Date().toISOString();
        setRows((prev) =>
          prev.map((item) =>
            item.id === selectedApp.id
              ? {
                  ...item,
                  status: draftStatus,
                  admin_notes: draftNotes.trim() || null,
                  reviewed_at: now,
                  updated_at: now,
                }
              : item
          )
        );
        setLogs((prev) => [
          {
            id: `local-${Date.now()}`,
            application_doc_id: selectedApp.id,
            application_id: selectedApp.application_id,
            action:
              selectedApp.status !== draftStatus
                ? "status_updated"
                : "note_updated",
            from_status: selectedApp.status,
            to_status: draftStatus,
            details: `${MEMBERSHIP_STATUS_META[draftStatus].labelBn} হিসেবে হালনাগাদ`,
            actor_id: "current",
            actor_name: "বর্তমান অ্যাডমিন",
            actor_role: "admin",
            created_at: now,
          },
          ...prev,
        ]);
      }
    });
  };

  const handleRevealIdentity = async () => {
    if (!selectedApp || !canViewSensitive) return;
    setRevealing(true);
    try {
      const res = await revealApplicantIdentityAction(selectedApp.id);
      if (res.success && res.identityNumber) {
        setRevealedIdentity({
          docId: selectedApp.id,
          type: (res.identityType || selectedApp.identity_type).toUpperCase(),
          number: res.identityNumber,
        });
      } else {
        setFeedback({ ok: false, msg: res.message });
      }
    } finally {
      setRevealing(false);
    }
  };

  const handleDelete = (app: MembershipApplication) => {
    const confirmMsg = isSuperAdmin
      ? `আপনি কি নিশ্চিতভাবে ${app.full_name} (${app.application_id})-এর আবেদনটি আর্কাইভে (Deleted) সরাতে চান? (সুপার এডমিন আর্কাইভে এটি সংরক্ষিত থাকবে)`
      : `আপনি সরাসরি মুছে ফেলতে পারবেন না — ${app.full_name} (${app.application_id})-এর আবেদন মুছে ফেলার জন্য সুপার এডমিনের কাছে অনুমোদন অনুরোধ পাঠাতে চান?`;

    if (!window.confirm(confirmMsg)) {
      return;
    }

    startTransition(async () => {
      const res = await deleteMembershipApplicationAction(app.id);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        const now = new Date().toISOString();
        if (res.pendingAuthorization) {
          setRequestedDeleteIds((prev) =>
            prev.includes(app.id) ? prev : [...prev, app.id]
          );
          setLogs((prev) => [
            {
              id: `local-${Date.now()}`,
              application_doc_id: app.id,
              application_id: app.application_id,
              action: "note_updated",
              from_status: app.status,
              to_status: app.status,
              details: "ডিলিট অনুমোদনের জন্য সুপার এডমিনকে অনুরোধ পাঠানো হয়েছে",
              actor_id: "current",
              actor_name: "বর্তমান ব্যবহারকারী",
              actor_role: "admin",
              created_at: now,
            },
            ...prev,
          ]);
        } else {
          setRows((prev) =>
            prev.map((item) =>
              item.id === app.id
                ? {
                    ...item,
                    is_deleted: true,
                    deleted_at: now,
                    deleted_by_name: "সুপার এডমিন",
                  }
                : item
            )
          );
          setLogs((prev) => [
            {
              id: `local-${Date.now()}`,
              application_doc_id: app.id,
              application_id: app.application_id,
              action: "deleted",
              from_status: app.status,
              to_status: null,
              details: "সুপার এডমিন আবেদনটি ডিলিটকৃত আর্কাইভে স্থানান্তর করেছেন",
              actor_id: "current",
              actor_name: "সুপার এডমিন",
              actor_role: "super_admin",
              created_at: now,
            },
            ...prev,
          ]);
        }
      }
    });
  };

  const handleRestore = (app: MembershipApplication) => {
    if (!isSuperAdmin) return;
    startTransition(async () => {
      const res = await restoreMembershipApplicationAction(app.id);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        const now = new Date().toISOString();
        setRows((prev) =>
          prev.map((item) =>
            item.id === app.id
              ? {
                  ...item,
                  is_deleted: false,
                  deleted_at: null,
                  deleted_by_name: null,
                }
              : item
          )
        );
        setLogs((prev) => [
          {
            id: `local-${Date.now()}`,
            application_doc_id: app.id,
            application_id: app.application_id,
            action: "restored",
            from_status: null,
            to_status: app.status,
            details: "সুপার এডমিন আর্কাইভ থেকে আবেদনটি পুনরুদ্ধার করেছেন",
            actor_id: "current",
            actor_name: "সুপার এডমিন",
            actor_role: "super_admin",
            created_at: now,
          },
          ...prev,
        ]);
      }
    });
  };

  const handleExportCsv = async () => {
    if (filtered.length === 0) return;

    const headers = [
      "Application ID",
      "Full Name (BN)",
      "Full Name (EN)",
      "EC Voter No",
      "Father Name",
      "Mother Name",
      "Date of Birth",
      "Age",
      "Mobile",
      "WhatsApp",
      "Email",
      "Ward",
      "Area",
      "Present Address",
      "Profession",
      "Interested In",
      "Blood Group",
      "Blood Donor Network",
      "Photo URL",
      "Status",
      "Admin Notes",
      "Submitted At",
    ];

    const csvLines = [
      headers.map(sanitizeCsvCell).join(","),
      ...filtered.map((r) =>
        [
          r.application_id,
          r.full_name,
          r.full_name_en ?? "",
          r.ec_voter_no ?? "",
          r.father_name ?? "",
          r.mother_name ?? "",
          r.date_of_birth,
          r.age_at_submission,
          r.mobile,
          r.whatsapp_number ?? "None",
          r.email ?? "",
          r.ward,
          r.area_name,
          r.present_address,
          r.profession,
          r.interested_in,
          r.blood_group ?? "",
          r.wants_to_donate_blood ? "Yes" : "No",
          r.photo_url ?? "",
          r.status,
          r.admin_notes ?? "",
          r.created_at,
        ]
          .map(sanitizeCsvCell)
          .join(",")
      ),
    ];

    const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ncp-bakalia-membership-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    await logMembershipExportAction({
      exportedCount: filtered.length,
      filterSummary: `ward=${wardFilter}, status=${statusFilter}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Export */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold text-[#0D1B16] sm:text-2xl">
            {isEn ? "Membership Applications" : "সদস্যপদ আবেদন"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("applications")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "applications"
                ? "bg-[#006A4E] text-white shadow-xs"
                : "border border-[#DBE7E1] bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            <span>
              {isEn
                ? `Applications (${fmt(stats.total)})`
                : `আবেদন (${fmt(stats.total)})`}
            </span>
          </button>

          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab("archived")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "archived"
                  ? "bg-[#E63946] text-white shadow-xs"
                  : "border border-red-200 bg-red-50/60 text-[#C81E2B] hover:bg-red-50"
              }`}
            >
              <Trash2 className="h-4 w-4" />
              <span>
                {isEn
                  ? `Deleted (${fmt(stats.deleted)})`
                  : `ডিলিটকৃত (${fmt(stats.deleted)})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab("audit")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "audit"
                ? "bg-[#006A4E] text-white shadow-xs"
                : "border border-[#DBE7E1] bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <History className="h-4 w-4" />
            <span>
              {isEn
                ? `Audit Log (${fmt(logs.length)})`
                : `অডিট লগ (${fmt(logs.length)})`}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#004D38] shadow-2xs transition hover:bg-emerald-50 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#006A4E]" />
            <span>CSV / Excel ({fmt(filtered.length)})</span>
          </button>
        </div>
      </div>

      {!isSuperAdmin && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/85 px-4 py-3 text-xs font-semibold text-amber-950 sm:text-sm">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            {isEn
              ? "You can view, print, and download applications. Editing requires Super Admin authorization, and delete requests await Super Admin approval."
              : "আপনি আবেদনসমূহ দেখতে, প্রিন্ট ও ডাউনলোড করতে পারবেন। আবেদন সম্পাদনা করা যাবে না এবং কোনো আবেদন মুছে ফেলার অনুরোধ করলে সুপার এডমিনের অনুমোদনের (Authorization) পর তা কার্যকর হবে।"}
          </span>
        </div>
      )}

      {/* KPI Quick Filters */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3">
        {[
          {
            id: "all",
            label: isEn ? "Total Apps" : "মোট আবেদন",
            val: stats.total,
            tone: "border-[#DBE7E1] bg-white text-[#0D1B16]",
          },
          {
            id: "pending",
            label: isEn ? "Pending" : "অপেক্ষমাণ",
            val: stats.pending,
            tone: "border-amber-200 bg-amber-50/70 text-amber-900",
          },
          {
            id: "under_review",
            label: isEn ? "Under Review" : "পর্যালোচনাধীন",
            val: stats.under_review,
            tone: "border-sky-200 bg-sky-50/70 text-sky-900",
          },
          {
            id: "approved",
            label: isEn ? "Approved" : "অনুমোদিত",
            val: stats.approved,
            tone: "border-emerald-200 bg-emerald-50/70 text-emerald-900",
          },
          {
            id: "rejected",
            label: isEn ? "Rejected" : "বাতিল",
            val: stats.rejected,
            tone: "border-red-200 bg-red-50/70 text-red-900",
          },
        ].map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => {
              setStatusFilter(card.id);
              setActiveTab("applications");
            }}
            className={`rounded-2xl border p-3 text-left transition ${card.tone} ${
              statusFilter === card.id ? "ring-2 ring-[#006A4E]" : ""
            }`}
          >
            <div className="text-[11px] font-bold opacity-80">{card.label}</div>
            <div className="mt-1 text-xl font-black sm:text-2xl">
              {fmt(card.val)}
            </div>
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-bold sm:text-sm ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/35 bg-red-50 text-red-900"
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {activeTab === "audit" ? (
        <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#0D1B16]">
            <History className="h-4 w-4 text-[#006A4E]" />
            <span>প্রশাসনিক কার্যক্রমের অডিট লগ</span>
          </h3>
          {logs.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              এখনো কোনো অডিট লগ রেকর্ড নেই।
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-1 py-3 text-xs sm:flex-row sm:items-center"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#F4F8F6] px-2 py-0.5 font-mono font-bold text-[#004D38]">
                        {log.application_id}
                      </span>
                      <span className="font-bold text-[#0D1B16]">
                        {log.details}
                      </span>
                    </div>
                    <div className="text-slate-500">
                      পরিচালক: <span className="font-semibold">{log.actor_name}</span>{" "}
                      ({log.actor_role})
                    </div>
                  </div>
                  <div className="shrink-0 text-[11px] font-medium text-slate-500">
                    {formatBengaliDate(log.created_at, { includeTime: true })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Search & Filters */}
          <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-2xs sm:p-4">
            <div className="grid gap-3 sm:grid-cols-12">
              <div className={`relative ${canUseVoterList ? "sm:col-span-5" : "sm:col-span-6"}`}>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isEn
                      ? "Search by name, mobile, application ID, or area..."
                      : "নাম, মোবাইল নম্বর, আবেদন আইডি বা এলাকা দিয়ে খুঁজুন..."
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] py-2 pl-9 pr-3 text-xs focus:border-[#006A4E] focus:bg-white focus:outline-hidden sm:text-sm"
                />
              </div>

              <div className="flex items-center gap-2 sm:col-span-3">
                <Filter className="h-4 w-4 shrink-0 text-[#006A4E]" />
                <select
                  value={wardFilter}
                  onChange={(e) => setWardFilter(e.target.value)}
                  aria-label="ওয়ার্ড ফিল্টার"
                  className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 text-xs font-semibold focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
                >
                  <option value="all">সকল ওয়ার্ড</option>
                  {MEMBERSHIP_WARD_OPTIONS.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className={canUseVoterList ? "sm:col-span-2" : "sm:col-span-3"}>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="স্ট্যাটাস ফিল্টার"
                  className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 text-xs font-semibold focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
                >
                  <option value="all">সকল স্ট্যাটাস</option>
                  {STATUS_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {MEMBERSHIP_STATUS_META[key].labelBn}
                    </option>
                  ))}
                </select>
              </div>

              {canUseVoterList && (
                <div className="sm:col-span-2">
                  <select
                    value={voterMatchFilter}
                    onChange={(e) => setVoterMatchFilter(e.target.value)}
                    aria-label="ভোটার যাচাই ফিল্টার"
                    className="w-full rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs font-bold text-[#004D38] focus:border-[#006A4E] focus:outline-hidden sm:text-sm"
                  >
                    <option value="all">ভোটার মিল: সব</option>
                    <option value="verified">ভোটার নিশ্চিত</option>
                    <option value="probable">সম্ভাব্য মিল</option>
                    <option value="under_18">১৮ বছরের নিচে</option>
                    <option value="none">তালিকায় মেলেনি</option>
                  </select>
                </div>
              )}
            </div>

            {canUseVoterList && voterDbConfigured && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-2 text-slate-600">
                  <span className="inline-flex items-center gap-1 font-bold text-[#004D38]">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    স্বয়ংক্রিয় ভোটার তালিকা যাচাই:
                  </span>
                  {voterMatchesLoading ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      মিল খোঁজা হচ্ছে...
                    </span>
                  ) : (
                    <>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800 ring-1 ring-emerald-200">
                        নিশ্চিত:{" "}
                        {toBengaliDigits(
                          rows.filter(
                            (r) =>
                              !r.is_deleted &&
                              (r.ec_verified ||
                                voterMatches[r.id]?.status === "verified")
                          ).length
                        )}
                      </span>
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 font-bold text-sky-800 ring-1 ring-sky-200">
                        সম্ভাব্য:{" "}
                        {toBengaliDigits(
                          Object.values(voterMatches).filter((m) => m.status === "probable").length
                        )}
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={voterMatchesLoading}
                  onClick={() => void fetchVoterMatches(rows)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DBE7E1] bg-[#F8FBFA] px-2.5 py-1 font-bold text-[#004D38] transition hover:bg-emerald-50 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${voterMatchesLoading ? "animate-spin" : ""}`} />
                  <span>পুনরায় যাচাই</span>
                </button>
              </div>
            )}
          </div>

          {/* Responsive List (Desktop Table + Mobile Cards) */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#DBE7E1] bg-white p-10 text-center text-sm text-slate-500">
              নির্বাচিত ফিল্টার অনুযায়ী কোনো সদস্যপদ আবেদন পাওয়া যায়নি।
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs lg:block">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="border-b border-[#DBE7E1] bg-[#F4F8F6] text-xs font-bold text-[#004D38]">
                      <tr>
                        <th className="px-4 py-3">ছবি ও আবেদনকারী</th>
                        <th className="px-4 py-3">আবেদন আইডি</th>
                        <th className="px-4 py-3">মোবাইল ও হোয়াটসঅ্যাপ</th>
                        <th className="px-4 py-3">ওয়ার্ড ও এলাকা</th>
                        <th className="px-4 py-3">পেশা ও আগ্রহ</th>
                        <th className="px-4 py-3">অবস্থা</th>
                        <th className="px-4 py-3 text-right">পদক্ষেপ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((app) => {
                        const meta =
                          MEMBERSHIP_STATUS_META[app.status] ??
                          MEMBERSHIP_STATUS_META.pending;
                        return (
                          <tr
                            key={app.id}
                            className="transition hover:bg-[#F8FBFA]"
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]">
                                  {app.photo_url ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={app.photo_url}
                                      alt={app.full_name}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <User className="h-5 w-5 text-slate-400" />
                                  )}
                                </div>
                                <div>
                                  <div className="font-bold text-[#0D1B16]">
                                    {app.full_name}
                                  </div>
                                  {app.full_name_en && (
                                    <div className="text-[10.5px] font-semibold text-slate-500 uppercase">
                                      {app.full_name_en}
                                    </div>
                                  )}
                                  <div className="text-xs text-slate-500">
                                    বয়স: {toBengaliDigits(app.age_at_submission)} বছর
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[#004D38]">
                              <div>{app.application_id}</div>
                              <div className="font-sans text-[11px] font-normal text-slate-500">
                                {formatBengaliDate(app.created_at, {
                                  includeTime: true,
                                })}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <div className="font-mono font-bold text-slate-800">
                                {app.mobile}
                              </div>
                              {app.whatsapp_number && (
                                <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-700">
                                  <MessageCircle className="h-3 w-3" />
                                  <span>{app.whatsapp_number}</span>
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <div className="font-bold text-[#006A4E]">
                                {getWardLabelBn(app.ward)}
                              </div>
                              <div className="text-slate-500">
                                {app.area_name}
                              </div>
                              {canUseVoterList && !app.is_deleted && voterDbConfigured && (
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openDetailModal(app)}
                                    className="inline-block text-left transition hover:opacity-85"
                                  >
                                    <VoterMatchPill
                                      summary={voterMatches[app.id]}
                                      loading={voterMatchesLoading}
                                      ecVerified={app.ec_verified}
                                      ecVoterNo={app.ec_voter_no}
                                    />
                                  </button>
                                  {isSuperAdmin && app.ec_verified && app.ec_sync_backup && (
                                    <button
                                      type="button"
                                      disabled={ecRollbackBusyId === app.id}
                                      onClick={() => void handleRollbackVoterSync(app)}
                                      title="ভুল হলে ১ ক্লিকে পূর্বের তথ্য ফিরিয়ে আনুন"
                                      className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-2xs transition hover:bg-[#B91C1C] disabled:opacity-60"
                                    >
                                      {ecRollbackBusyId === app.id ? (
                                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                      ) : (
                                        <Undo2 className="h-2.5 w-2.5" />
                                      )}
                                      <span>রোলব্যাক</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">
                              <div className="font-semibold">
                                {getProfessionLabelBn(app.profession)}
                              </div>
                              <div>{getInterestLabelBn(app.interested_in)}</div>
                              {app.blood_group && (
                                <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold text-[#B21F2A]">
                                  রক্ত: {app.blood_group}
                                  {app.wants_to_donate_blood ? " • ডোনার" : ""}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                                >
                                  {meta.labelBn}
                                </span>
                                {app.is_deleted && (
                                  <span className="inline-flex rounded-full border border-red-300 bg-red-100 px-2 py-0.5 text-[10px] font-bold text-[#C81E2B]">
                                    আর্কাইভড / ডিলিটকৃত
                                  </span>
                                )}
                                {!app.is_deleted &&
                                  requestedDeleteIds.includes(app.id) && (
                                    <span className="inline-flex rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                      ডিলিট অনুমোদন বাকি
                                    </span>
                                  )}
                              </div>
                              {app.is_deleted && app.deleted_at && (
                                <div className="mt-1 text-[10px] text-red-700">
                                  ডিলিট:{" "}
                                  {formatBengaliDate(app.deleted_at, {
                                    includeTime: true,
                                  })}
                                  {app.delete_requested_by_name &&
                                    ` (${app.delete_requested_by_name})`}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {app.status === "approved" && !app.is_deleted && (() => {
                                  const wa = buildMemberWhatsAppCongrats(app, siteOrigin);
                                  if (!wa.waUrl) return null;
                                  return (
                                    <a
                                      href={wa.waUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="WhatsApp-এ অভিনন্দন ও ডিজিটাল কার্ড লিংক পাঠান"
                                      className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-[#15803D]"
                                    >
                                      <MessageCircle className="h-3.5 w-3.5" />
                                      <span>অভিনন্দন</span>
                                    </a>
                                  );
                                })()}
                                {canUseVoterList && (
                                  <Link
                                    href={`/admin/voter-lookup?name=${encodeURIComponent(app.full_name || "")}${app.father_name ? `&father=${encodeURIComponent(app.father_name)}` : ""}&ward=${encodeURIComponent((app.ward || "").replace(/\D/g, ""))}`}
                                    target="_blank"
                                    title="ভোটার তালিকায় যাচাই করুন"
                                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-800 transition hover:bg-blue-100"
                                  >
                                    <SearchCheck className="h-3.5 w-3.5" />
                                    <span>ভোটার যাচাই</span>
                                  </Link>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openCardModalForApp(app)}
                                  title="আইডি কার্ড / ভিজিটিং কার্ড তৈরি"
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
                                >
                                  <IdCard className="h-3.5 w-3.5 text-[#006A4E]" />
                                  <span>কার্ড</span>
                                </button>
                                <Link
                                  href={`/admin/membership-print/${app.id}?autoprint=1`}
                                  target="_blank"
                                  title="ফাইল প্রিন্ট করুন"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#DBE7E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#004D38] transition hover:bg-[#F4F8F6]"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                  <span>প্রিন্ট</span>
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => downloadMembershipDossierFile(app)}
                                  title="ফাইল হিসেবে ডাউনলোড করুন"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#006A4E]/30 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-[#004D38] transition hover:bg-emerald-100"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>ডাউনলোড</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDetailModal(app)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#004D38]"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>দেখুন</span>
                                </button>
                                {app.is_deleted ? (
                                  isSuperAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => handleRestore(app)}
                                      title="পুনরুদ্ধার করুন"
                                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                                    >
                                      <RotateCcw className="h-3.5 w-3.5" />
                                      <span>পুনরুদ্ধার</span>
                                    </button>
                                  )
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(app)}
                                    title={
                                      isSuperAdmin
                                        ? "মুছে ফেলুন (আর্কাইভে থাকবে)"
                                        : "ডিলিট অনুমোদন অনুরোধ পাঠান"
                                    }
                                    className="rounded-lg border border-red-200 p-1.5 text-[#E63946] transition hover:bg-red-50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Card View */}
              <div className="space-y-3 lg:hidden">
                {filtered.map((app) => {
                  const meta =
                    MEMBERSHIP_STATUS_META[app.status] ??
                    MEMBERSHIP_STATUS_META.pending;
                  return (
                    <div
                      key={app.id}
                      className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]">
                            {app.photo_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={app.photo_url}
                                alt={app.full_name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <User className="h-5 w-5 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] font-bold text-[#006A4E]">
                              {app.application_id}
                            </div>
                            <div className="truncate text-base font-extrabold text-[#0D1B16]">
                              {app.full_name}
                            </div>
                            {app.full_name_en && (
                              <div className="truncate text-[10.5px] font-bold text-slate-500 uppercase">
                                {app.full_name_en}
                              </div>
                            )}
                            <div className="text-xs text-slate-500">
                              {getWardLabelBn(app.ward)} • {app.area_name}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.labelBn}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-3">
                          <a
                            href={`tel:${app.mobile}`}
                            className="inline-flex items-center gap-1 font-bold text-[#004D38]"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            <span>{app.mobile}</span>
                          </a>
                          {app.whatsapp_number && (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>{app.whatsapp_number}</span>
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canUseVoterList && !app.is_deleted && voterDbConfigured && (
                            <>
                              <VoterMatchPill
                                summary={voterMatches[app.id]}
                                loading={voterMatchesLoading}
                                ecVerified={app.ec_verified}
                                ecVoterNo={app.ec_voter_no}
                              />
                              {isSuperAdmin && app.ec_verified && app.ec_sync_backup && (
                                <button
                                  type="button"
                                  disabled={ecRollbackBusyId === app.id}
                                  onClick={() => void handleRollbackVoterSync(app)}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-2xs transition hover:bg-[#B91C1C] disabled:opacity-60"
                                >
                                  {ecRollbackBusyId === app.id ? (
                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                  ) : (
                                    <Undo2 className="h-2.5 w-2.5" />
                                  )}
                                  <span>রোলব্যাক</span>
                                </button>
                              )}
                            </>
                          )}
                          <span className="text-slate-500">
                            বয়স {toBengaliDigits(app.age_at_submission)} বছর
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {app.status === "approved" && !app.is_deleted && (() => {
                          const wa = buildMemberWhatsAppCongrats(app, siteOrigin);
                          if (!wa.waUrl) return null;
                          return (
                            <a
                              href={wa.waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#16A34A] px-3 py-2 text-xs font-extrabold text-white shadow-2xs"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>অভিনন্দন (WhatsApp)</span>
                            </a>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => openDetailModal(app)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#006A4E] px-2.5 py-2 text-xs font-bold text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>দেখুন</span>
                        </button>
                        {canUseVoterList && (
                          <Link
                            href={`/admin/voter-lookup?name=${encodeURIComponent(app.full_name || "")}${app.father_name ? `&father=${encodeURIComponent(app.father_name)}` : ""}&ward=${encodeURIComponent((app.ward || "").replace(/\D/g, ""))}`}
                            target="_blank"
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-bold text-blue-800"
                          >
                            <SearchCheck className="h-3.5 w-3.5" />
                            <span>ভোটার যাচাই</span>
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => openCardModalForApp(app)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-bold text-amber-900"
                        >
                          <IdCard className="h-3.5 w-3.5 text-[#006A4E]" />
                          <span>কার্ড</span>
                        </button>
                        <Link
                          href={`/admin/membership-print/${app.id}?autoprint=1`}
                          target="_blank"
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-2.5 py-2 text-xs font-bold text-[#004D38]"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>প্রিন্ট</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => downloadMembershipDossierFile(app)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#006A4E]/30 bg-emerald-50 px-2.5 py-2 text-xs font-bold text-[#004D38]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>ডাউনলোড</span>
                        </button>
                        {app.is_deleted ? (
                          isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => handleRestore(app)}
                              className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emerald-800"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>পুনরুদ্ধার</span>
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDelete(app)}
                            aria-label={
                              isSuperAdmin
                                ? "মুছে ফেলুন"
                                : "ডিলিট অনুমোদন অনুরোধ পাঠান"
                            }
                            className="rounded-xl border border-red-200 px-2.5 py-2 text-xs font-bold text-[#E63946]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      {app.is_deleted && (
                        <div className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-[#C81E2B]">
                          ডিলিটকৃত আর্কাইভ •{" "}
                          {formatBengaliDate(app.deleted_at, { includeTime: true })}
                        </div>
                      )}
                      {!app.is_deleted && requestedDeleteIds.includes(app.id) && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900">
                          ডিলিট অনুমোদনের (Super Admin) অপেক্ষায় রয়েছে
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      {/* Detail & Review Modal */}
      {selectedApp && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#DBE7E1] bg-white px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]">
                  {selectedApp.photo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedApp.photo_url}
                      alt={selectedApp.full_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-5 w-5 text-slate-400" />
                  )}
                </div>
                <div>
                  <div className="font-mono text-xs font-bold text-[#006A4E]">
                    {selectedApp.application_id}
                  </div>
                  <h3 className="text-lg font-extrabold text-[#0D1B16]">
                    {selectedApp.full_name}
                  </h3>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canUseVoterList && (
                  <Link
                    href={`/admin/voter-lookup?name=${encodeURIComponent(selectedApp.full_name || "")}${selectedApp.father_name ? `&father=${encodeURIComponent(selectedApp.father_name)}` : ""}&ward=${encodeURIComponent((selectedApp.ward || "").replace(/\D/g, ""))}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800 transition hover:bg-blue-100"
                  >
                    <SearchCheck className="h-3.5 w-3.5" />
                    <span>ভোটার যাচাই</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => openCardModalForApp(selectedApp)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
                >
                  <IdCard className="h-3.5 w-3.5 text-[#006A4E]" />
                  <span>আইডি / ভিজিটিং কার্ড</span>
                </button>
                <Link
                  href={`/admin/membership-print/${selectedApp.id}?autoprint=1`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs font-bold text-[#004D38] transition hover:bg-[#F4F8F6]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>প্রিন্ট</span>
                </Link>
                <button
                  type="button"
                  onClick={() => downloadMembershipDossierFile(selectedApp)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#006A4E]/30 bg-emerald-50 px-3 py-2 text-xs font-bold text-[#004D38] transition hover:bg-emerald-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>ডাউনলোড</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="বন্ধ করুন"
                  className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              {selectedApp.is_deleted && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-900">
                  <div>
                    <div className="font-extrabold">
                      এটি একটি ডিলিটকৃত ফাইল (সুপার এডমিন আর্কাইভ)
                    </div>
                    <div className="mt-0.5 text-[11px]">
                      ডিলিটের সময়:{" "}
                      {formatBengaliDate(selectedApp.deleted_at, {
                        includeTime: true,
                      })}
                      {selectedApp.delete_requested_by_name &&
                        ` • অনুরোধকারী: ${selectedApp.delete_requested_by_name}`}
                      {selectedApp.deleted_by_name &&
                        ` • অনুমোদনকারী: ${selectedApp.deleted_by_name}`}
                    </div>
                  </div>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleRestore(selectedApp)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-1.5 font-bold text-white transition hover:bg-emerald-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>পুনরুদ্ধার করুন</span>
                    </button>
                  )}
                </div>
              )}

              {/* Applicant Info Grid */}
              <div className="grid gap-3 rounded-2xl border border-[#E6EFEA] bg-[#F9FCFA] p-4 text-xs sm:grid-cols-2 sm:text-sm">
                <div>
                  <span className="font-semibold text-slate-500">নাম (বাংলা): </span>
                  <span className="font-bold text-[#0D1B16]">
                    {selectedApp.full_name}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">নাম (ইংরেজি): </span>
                  <span className="font-bold text-[#004D38] uppercase">
                    {selectedApp.full_name_en || "যুক্ত করা হয়নি"}
                  </span>
                </div>
                {selectedApp.ec_voter_no && (
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-0.5 text-xs font-extrabold text-emerald-800">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span>ইসি ভোটার তথ্য যাচাইকৃত ও সংযুক্ত</span>
                      <span className="font-mono">({selectedApp.ec_voter_no})</span>
                    </span>
                    {isSuperAdmin && selectedApp.ec_verified && selectedApp.ec_sync_backup && (
                      <button
                        type="button"
                        disabled={ecRollbackBusyId === selectedApp.id}
                        onClick={() => void handleRollbackVoterSync(selectedApp)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-3 py-1 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-[#B91C1C] disabled:opacity-60"
                      >
                        {ecRollbackBusyId === selectedApp.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Undo2 className="h-3 w-3" />
                        )}
                        <span>১-ক্লিক রোলব্যাক</span>
                      </button>
                    )}
                  </div>
                )}
                <div>
                  <span className="font-semibold text-slate-500">পিতার নাম: </span>
                  <span className="font-bold text-[#0D1B16]">
                    {selectedApp.father_name || "প্রদান করা হয়নি"}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">মাতার নাম: </span>
                  <span className="font-bold text-[#0D1B16]">
                    {selectedApp.mother_name || "প্রদান করা হয়নি"}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">জন্মতারিখ: </span>
                  <span className="font-bold text-[#0D1B16]">
                    {selectedApp.date_of_birth} ({toBengaliDigits(selectedApp.age_at_submission)}{" "}
                    বছর)
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">মোবাইল: </span>
                  <a
                    href={`tel:${selectedApp.mobile}`}
                    className="font-bold text-[#006A4E] underline"
                  >
                    {selectedApp.mobile}
                  </a>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">হোয়াটসঅ্যাপ: </span>
                  <span className="font-bold text-emerald-700">
                    {selectedApp.whatsapp_number
                      ? selectedApp.is_mobile_whatsapp
                        ? `${selectedApp.whatsapp_number} (মোবাইলের সাথে একই)`
                        : selectedApp.whatsapp_number
                      : "নেই"}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">ইমেইল: </span>
                  <span className="font-bold text-[#0D1B16]">
                    {selectedApp.email || "নেই"}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">ওয়ার্ড ও এলাকা: </span>
                  <span className="font-bold text-[#004D38]">
                    {getWardLabelBn(selectedApp.ward)} • {selectedApp.area_name}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-slate-500">
                    বর্তমান ঠিকানা:{" "}
                  </span>
                  <span className="font-bold text-[#0D1B16]">
                    {selectedApp.present_address}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">পেশা: </span>
                  <span className="font-bold text-[#0D1B16]">
                    {getProfessionLabelBn(selectedApp.profession)}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">
                    আগ্রহের ক্ষেত্র:{" "}
                  </span>
                  <span className="font-bold text-[#0D1B16]">
                    {getInterestLabelBn(selectedApp.interested_in)}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">
                    রক্তের গ্রুপ:{" "}
                  </span>
                  <span className="font-bold text-[#B21F2A]">
                    {selectedApp.blood_group
                      ? `${selectedApp.blood_group}${
                          selectedApp.wants_to_donate_blood
                            ? " (জরুরি ডোনার নেটওয়ার্কে যুক্ত)"
                            : ""
                        }`
                      : "উল্লেখ নেই"}
                  </span>
                </div>
                {selectedApp.previous_involvement && (
                  <div className="sm:col-span-2">
                    <span className="font-semibold text-slate-500">
                      পূর্ববর্তী সংগঠন:{" "}
                    </span>
                    <span className="text-[#0D1B16]">
                      {selectedApp.previous_involvement}
                    </span>
                  </div>
                )}
                {selectedApp.motivation && (
                  <div className="sm:col-span-2">
                    <span className="font-semibold text-slate-500">
                      যোগদানের কারণ:{" "}
                    </span>
                    <span className="text-[#0D1B16]">
                      {selectedApp.motivation}
                    </span>
                  </div>
                )}
              </div>

              {/* Authorized Admin Automated Voter List Match + Super Admin 1-Click / Manual Voter Sync Card */}
              {canUseVoterList && !selectedApp.is_deleted && voterDbConfigured && (() => {
                const vm = voterMatches[selectedApp.id];
                const autoCand = vm?.bestCandidate ?? null;
                const manualCand = manualCandidates[selectedManualIdx] ?? null;
                const activeCand = manualCand || autoCand;
                const isManualSource = Boolean(manualCand);

                return (
                  <div
                    className={`rounded-2xl border p-4 text-xs ${
                      selectedApp.ec_verified || vm?.status === "verified"
                        ? "border-emerald-300 bg-emerald-50/75"
                        : vm?.status === "probable"
                          ? "border-sky-200 bg-sky-50/70"
                          : "border-slate-200 bg-slate-50/80"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-[#0D1B16] sm:text-sm">
                          {isSuperAdmin
                            ? "ইসি ভোটার তালিকা যাচাই ও অটো-পূরণ"
                            : "ইসি ভোটার তালিকা যাচাই"}
                        </span>
                        <VoterMatchPill
                          summary={vm}
                          loading={voterMatchesLoading}
                          ecVerified={selectedApp.ec_verified}
                          ecVoterNo={selectedApp.ec_voter_no}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {activeCand && (
                          <Link
                            href={`/admin/voter-print?id=${activeCand.id}&autoprint=1`}
                            target="_blank"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DBE7E1] bg-white px-2.5 py-1 text-[11px] font-bold text-[#004D38] transition hover:bg-emerald-50"
                          >
                            <Printer className="h-3 w-3" />
                            <span>ভোটার স্লিপ / PDF</span>
                          </Link>
                        )}
                        <Link
                          href={`/admin/voter-lookup?name=${encodeURIComponent(selectedApp.full_name || "")}${selectedApp.father_name ? `&father=${encodeURIComponent(selectedApp.father_name)}` : ""}&ward=${encodeURIComponent((selectedApp.ward || "").replace(/\D/g, ""))}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-bold text-blue-800 transition hover:bg-blue-50"
                        >
                          <SearchCheck className="h-3 w-3" />
                          <span>পূর্ণ তালিকা</span>
                        </Link>
                      </div>
                    </div>

                    {/* Manual Voter Number Direct Lookup Input */}
                    <div className="mt-3 rounded-xl border border-[#DBE7E1] bg-white/95 p-3">
                      <label
                        htmlFor="manual-voter-no-input"
                        className="mb-1.5 block text-[11px] font-extrabold text-[#004D38]"
                      >
                        ভোটার নম্বর দিয়ে সরাসরি সঠিক তথ্য আনুন (সদস্য ভুল/অসম্পূর্ণ লিখলেও অটো সঠিক হবে):
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          id="manual-voter-no-input"
                          type="text"
                          value={manualVoterNoInput}
                          onChange={(e) => {
                            setManualVoterNoInput(e.target.value);
                            setManualLookupError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleLookupByVoterNo();
                            }
                          }}
                          placeholder="ভোটার নম্বর লিখুন (বাংলা বা ইংরেজি, যেমন: 151663...)"
                          className="min-w-0 flex-1 rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 font-mono text-xs font-bold text-[#0D1B16] focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={manualLookupBusy}
                            onClick={() => void handleLookupByVoterNo()}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#004D38] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#003627] disabled:opacity-60 sm:flex-none"
                          >
                            {manualLookupBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Search className="h-3.5 w-3.5" />
                            )}
                            <span>খুঁজে আনুন</span>
                          </button>
                          {isManualSource && (
                            <button
                              type="button"
                              onClick={() => {
                                setManualCandidates([]);
                                setManualLookupError(null);
                              }}
                              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                            >
                              রিসেট
                            </button>
                          )}
                        </div>
                      </div>

                      {manualCandidates.length > 1 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-bold text-slate-500">
                            একাধিক মিল ({toBengaliDigits(manualCandidates.length)}টি):
                          </span>
                          {manualCandidates.map((mc, idx) => (
                            <button
                              key={mc.id}
                              type="button"
                              onClick={() => setSelectedManualIdx(idx)}
                              className={`rounded-lg border px-2 py-0.5 font-semibold ${
                                idx === selectedManualIdx
                                  ? "border-[#006A4E] bg-[#006A4E] text-white"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              {mc.nameBn} (W{toBengaliDigits(mc.ward)})
                            </button>
                          ))}
                        </div>
                      )}

                      {manualLookupError && (
                        <p className="mt-1.5 text-[11px] font-bold text-red-700">
                          {manualLookupError}
                        </p>
                      )}
                    </div>

                    {activeCand ? (
                      <div className="mt-3 space-y-3 rounded-xl border border-emerald-200/80 bg-white p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                            <span className="rounded-full bg-[#004D38]/10 px-2 py-0.5 font-extrabold text-[#004D38]">
                              {isManualSource ? "ভোটার নম্বর থেকে প্রাপ্ত" : `অটো মিল (${toBengaliDigits(activeCand.confidence)}%)`}
                            </span>
                            {!isManualSource && vm?.nameMatched && (
                              <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">
                                নাম ✓
                              </span>
                            )}
                            {!isManualSource && vm?.fatherMatched && (
                              <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">
                                পিতা ✓
                              </span>
                            )}
                            {!isManualSource && vm?.dobMatched && (
                              <span className="rounded bg-emerald-600 px-2 py-0.5 text-white">
                                জন্মতারিখ ✓
                              </span>
                            )}
                            {!isManualSource && vm?.wardMatched && (
                              <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">
                                ওয়ার্ড ✓
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid gap-1.5 text-xs sm:grid-cols-2">
                          <div>
                            <span className="text-slate-400">ইসি নাম: </span>
                            <strong className="text-[#0D1B16]">{activeCand.nameBn}</strong>
                          </div>
                          <div>
                            <span className="text-slate-400">ভোটার নং: </span>
                            <span className="font-mono font-bold text-[#004D38]">
                              {activeCand.voterNo}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">পিতা / স্বামী: </span>
                            <span className="font-semibold text-slate-800">
                              {activeCand.fatherBn || "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">মাতা: </span>
                            <span className="font-semibold text-slate-800">
                              {activeCand.motherBn || "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">ইসি জন্মতারিখ: </span>
                            <span className="font-mono font-semibold text-slate-800">
                              {activeCand.dob || "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">ওয়ার্ড ও এলাকা: </span>
                            <span className="font-bold text-[#006A4E]">
                              ওয়ার্ড {toBengaliDigits(activeCand.ward)} • {activeCand.areaName}
                            </span>
                          </div>
                          {activeCand.occupationBn && (
                            <div>
                              <span className="text-slate-400">ইসি পেশা: </span>
                              <span className="font-semibold text-slate-800">
                                {activeCand.occupationBn}
                              </span>
                            </div>
                          )}
                          {activeCand.addressBn && (
                            <div className="sm:col-span-2">
                              <span className="text-slate-400">ইসি ঠিকানা: </span>
                              <span className="text-slate-700">
                                {activeCand.addressBn}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* 1-Click Apply EC Details + English Name Field + Confirmation Step (Super Admin only) */}
                        {isSuperAdmin && (
                        <div className="space-y-2.5 border-t border-emerald-100 pt-3">
                          <div className="grid gap-2.5 sm:grid-cols-12 sm:items-end">
                            <div className="sm:col-span-7">
                              <label
                                htmlFor="ec-english-name-input"
                                className="mb-1 block text-[11px] font-bold text-slate-700"
                              >
                                নাম (ইংরেজি) — শুধু এটি টাইপ করুন (বাকি সব অটো বসবে)
                              </label>
                              <input
                                id="ec-english-name-input"
                                type="text"
                                value={ecEnglishNameInput}
                                onChange={(e) => setEcEnglishNameInput(e.target.value)}
                                placeholder="যেমন: MD ARIF MAINUDDIN"
                                className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3 py-2 text-xs font-bold uppercase text-[#0D1B16] placeholder:normal-case placeholder:font-normal focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
                              />
                            </div>
                            <div className="sm:col-span-5">
                              <button
                                type="button"
                                disabled={ecSyncBusy}
                                onClick={() =>
                                  setConfirmEcSync({
                                    appId: selectedApp.id,
                                    candidate: activeCand,
                                  })
                                }
                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#004D38] disabled:opacity-60"
                              >
                                <CheckCircle2 className="h-4 w-4 text-amber-300" />
                                <span>১ ক্লিকে ভোটার তথ্য যোগ করুন</span>
                              </button>
                            </div>
                          </div>

                          <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-bold text-[#004D38]">
                            <input
                              type="checkbox"
                              checked={ecAlsoApprove}
                              onChange={(e) => setEcAlsoApprove(e.target.checked)}
                              className="h-3.5 w-3.5 accent-[#006A4E]"
                            />
                            <span>সঠিক তথ্য বসানোর সাথে সাথে সদস্যপদ অনুমোদিত (Approved) করুন</span>
                          </label>

                          {/* Second Confirmation Step Before Overwriting Applicant Details */}
                          {confirmEcSync &&
                            confirmEcSync.appId === selectedApp.id &&
                            confirmEcSync.candidate.id === activeCand.id && (
                              <div className="space-y-2.5 rounded-xl border-2 border-amber-400 bg-amber-50 p-3.5 text-xs text-amber-950 shadow-xs">
                                <div className="font-extrabold">
                                  নিশ্চিত করুন — নিচের ইসি ভোটার তথ্যগুলো সদস্যের প্রোফাইলে বসানো হবে:
                                </div>
                                <div className="grid gap-1 rounded-lg border border-amber-200 bg-white/90 p-2.5 text-[11px] sm:grid-cols-2">
                                  <div>
                                    <span className="text-slate-500">নাম: </span>
                                    <span className="line-through opacity-60">{selectedApp.full_name}</span>{" "}
                                    → <strong className="text-[#004D38]">{activeCand.nameBn}</strong>
                                  </div>
                                  <div>
                                    <span className="text-slate-500">ভোটার নং: </span>
                                    <strong className="font-mono text-[#004D38]">{activeCand.voterNo}</strong>
                                  </div>
                                  <div>
                                    <span className="text-slate-500">পিতা: </span>
                                    <strong>{activeCand.fatherBn || "—"}</strong>
                                  </div>
                                  <div>
                                    <span className="text-slate-500">জন্মতারিখ: </span>
                                    <strong className="font-mono">
                                      {ecDobToIsoDate(activeCand.dob) || selectedApp.date_of_birth}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="text-slate-500">ওয়ার্ড ও এলাকা: </span>
                                    <strong>
                                      ওয়ার্ড {toBengaliDigits(activeCand.ward)} • {activeCand.areaName}
                                    </strong>
                                  </div>
                                  {ecEnglishNameInput.trim() && (
                                    <div>
                                      <span className="text-slate-500">ইংরেজি নাম: </span>
                                      <strong className="uppercase">{ecEnglishNameInput.trim()}</strong>
                                    </div>
                                  )}
                                  {ecAlsoApprove && (
                                    <div className="font-extrabold text-emerald-700 sm:col-span-2">
                                      অবস্থা: অনুমোদিত (Approved) হিসেবে সংরক্ষিত হবে
                                    </div>
                                  )}
                                </div>
                                <div className="flex flex-wrap justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={ecSyncBusy}
                                    onClick={() => setConfirmEcSync(null)}
                                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                                  >
                                    বাতিল
                                  </button>
                                  <button
                                    type="button"
                                    disabled={ecSyncBusy}
                                    onClick={() =>
                                      void handleApplyVoterToMember(selectedApp, activeCand)
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#006A4E] px-4 py-1.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60"
                                  >
                                    {ecSyncBusy ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Check className="h-3.5 w-3.5" />
                                    )}
                                    <span>হ্যাঁ, নিশ্চিত যোগ করুন</span>
                                  </button>
                                </div>
                              </div>
                            )}
                        </div>
                        )}
                      </div>
                    ) : vm && !voterMatchesLoading ? (
                      <p className="mt-2.5 text-[11px] text-slate-600">
                        {vm.status === "under_18"
                          ? "আবেদনকারীর বয়স ১৮ বছরের কম হওয়ায় ভোটার তালিকায় থাকার কথা নয়।"
                          : vm.nonBengaliInput
                            ? "আবেদনকারী নাম ইংরেজিতে লিখেছেন — উপরে ভোটার নম্বর লিখে 'খুঁজে আনুন' চাপুন অথবা 'পূর্ণ তালিকা' থেকে নম্বর সংগ্রহ করুন।"
                            : "স্বয়ংক্রিয় সার্চে সরাসরি মিল পাওয়া যায়নি। উপরে সরাসরি ভোটার নম্বর লিখে 'খুঁজে আনুন' দিন।"}
                      </p>
                    ) : null}

                    {/* Persistent Red 1-Click Rollback Bar (Visible whenever an EC sync backup exists for Super Admin) */}
                    {isSuperAdmin && selectedApp.ec_verified && selectedApp.ec_sync_backup && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50/90 px-3.5 py-2.5 text-xs">
                        <div className="space-y-0.5 text-red-950">
                          <div className="font-extrabold">
                            ভুল ভোটার তথ্য যুক্ত হয়ে গেছে? ১ ক্লিকেই আগের অবস্থায় ফিরিয়ে আনুন
                          </div>
                          <div className="text-[11px] text-red-800">
                            পূর্বের আবেদনকারী নাম: <strong>{selectedApp.ec_sync_backup.full_name}</strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={ecRollbackBusyId === selectedApp.id}
                          onClick={() => void handleRollbackVoterSync(selectedApp)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#DC2626] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#B91C1C] active:scale-95 disabled:opacity-60"
                        >
                          {ecRollbackBusyId === selectedApp.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Undo2 className="h-3.5 w-3.5" />
                          )}
                          <span>১-ক্লিক রোলব্যাক</span>
                        </button>
                      </div>
                    )}

                    {ecSyncFeedback && (
                      <div
                        className={`mt-3 rounded-xl border px-3 py-2 text-xs font-bold ${
                          ecSyncFeedback.ok
                            ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                            : "border-red-200 bg-red-50 text-red-900"
                        }`}
                      >
                        {ecSyncFeedback.msg}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 1-Click WhatsApp Congratulations & Digital Card Link (for Approved Members) */}
              {selectedApp.status === "approved" && !selectedApp.is_deleted && (() => {
                const wa = buildMemberWhatsAppCongrats(selectedApp, siteOrigin);
                const copyKey = `modal-${selectedApp.id}`;
                return (
                  <div className="rounded-2xl border border-emerald-300 bg-gradient-to-br from-emerald-50 to-teal-50/70 p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#004D38] sm:text-sm">
                          <MessageCircle className="h-4 w-4 text-[#16A34A]" />
                          <span>অভিনন্দন ও ডিজিটাল কার্ড লিংক পাঠান (WhatsApp)</span>
                        </div>
                        <p className="text-[11px] text-slate-600">
                          {wa.phoneDisplay
                            ? `প্রাপক: ${wa.phoneDisplay} (${wa.isDedicatedWhatsapp ? "হোয়াটসঅ্যাপ নম্বর" : "মোবাইল নম্বরে"})`
                            : "সঠিক মোবাইল নম্বর নেই — বার্তা কপি করে পাঠাতে পারবেন।"}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {wa.waUrl && (
                          <a
                            href={wa.waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#15803D]"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>WhatsApp-এ পাঠান</span>
                            <ExternalLink className="h-3 w-3 opacity-80" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyWhatsAppMsg(wa.messageText, copyKey)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-[#004D38] transition hover:bg-emerald-50"
                        >
                          {copiedWaKey === copyKey ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              <span>বার্তা কপি হয়েছে</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>বার্তা কপি</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 rounded-xl border border-emerald-200/80 bg-white/85 px-3 py-2 text-[11px] text-slate-600">
                      <span className="font-bold text-[#004D38]">ডিজিটাল কার্ড লিংক: </span>
                      <span className="break-all font-mono">{wa.verifyUrl}</span>
                    </div>
                  </div>
                );
              })()}

              {/* Restricted Sensitive Identity Box */}
              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-950 sm:text-sm">
                    <Lock className="h-4 w-4 text-amber-700" />
                    <span>পরিচয়পত্র তথ্য (NID / BRC — সংবেদনশীল)</span>
                  </div>
                  {selectedApp.has_identity_number ? (
                    <span className="font-mono text-xs font-bold text-amber-900">
                      {selectedApp.identity_type.toUpperCase()}:{" "}
                      {revealedIdentity?.docId === selectedApp.id
                        ? revealedIdentity.number
                        : selectedApp.identity_masked || "********"}
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-slate-600">
                      সংযুক্ত করা হয়নি
                    </span>
                  )}
                </div>

                {selectedApp.has_identity_number && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/70 pt-2.5 text-xs">
                    {canViewSensitive ? (
                      <>
                        <span className="text-amber-900">
                          নিরাপদ অডিট লগ সংরক্ষণের মাধ্যমে ডিক্রিপ্ট হবে।
                        </span>
                        {revealedIdentity?.docId !== selectedApp.id && (
                          <button
                            type="button"
                            onClick={handleRevealIdentity}
                            disabled={revealing}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 font-bold text-white transition hover:bg-amber-800"
                          >
                            {revealing ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <ShieldCheck className="h-3.5 w-3.5" />
                            )}
                            <span>যাচাইয়ের জন্য দেখুন</span>
                          </button>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        <span>
                          পূর্ণ নম্বর দেখার অনুমতি শুধুমাত্র অনুমোদিত এডমিনের জন্য।
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Status & Notes Control (Editable ONLY by Super Admin) */}
              {isSuperAdmin ? (
                <div className="space-y-3 rounded-2xl border border-[#DBE7E1] bg-white p-4">
                  <div className="text-xs font-extrabold text-[#0D1B16] sm:text-sm">
                    আবেদনের স্ট্যাটাস ও প্রশাসনিক নোট (সুপার এডমিন নিয়ন্ত্রণ)
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {STATUS_KEYS.map((st) => {
                      const active = draftStatus === st;
                      const meta = MEMBERSHIP_STATUS_META[st];
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setDraftStatus(st)}
                          className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                            active
                              ? "border-[#006A4E] bg-[#006A4E] text-white shadow-xs"
                              : `${meta.badgeClass} opacity-80 hover:opacity-100`
                          }`}
                        >
                          {meta.labelEn}
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label
                      htmlFor="admin_internal_notes"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      অভ্যন্তরীণ প্রশাসনিক নোট
                    </label>
                    <textarea
                      id="admin_internal_notes"
                      rows={3}
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      placeholder="যাচাই-বাছাই সংক্রান্ত মন্তব্য বা রেফারেন্স নোট লিখুন..."
                      className="w-full rounded-xl border border-[#DBE7E1] bg-[#F8FBFA] px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
                    />
                  </div>

                  {feedback && (
                    <div
                      className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                        feedback.ok
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : "border-red-200 bg-red-50 text-red-900"
                      }`}
                    >
                      {feedback.msg}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {selectedApp.status === "approved" && (() => {
                      const wa = buildMemberWhatsAppCongrats(selectedApp, siteOrigin);
                      if (!wa.waUrl) return null;
                      return (
                        <a
                          href={wa.waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#15803D] sm:text-sm"
                        >
                          <MessageCircle className="h-4 w-4" />
                          <span>WhatsApp-এ অভিনন্দন পাঠান</span>
                        </a>
                      );
                    })()}
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleSaveReview}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#004D38] disabled:opacity-60 sm:text-sm"
                    >
                      {isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      <span>সিদ্ধান্ত সংরক্ষণ করুন</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs sm:text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-amber-950">
                        বর্তমান অবস্থা:{" "}
                        {MEMBERSHIP_STATUS_META[selectedApp.status]?.labelBn ??
                          selectedApp.status}
                      </div>
                      {selectedApp.admin_notes && (
                        <p className="mt-1 text-xs text-slate-700">
                          প্রশাসনিক নোট: {selectedApp.admin_notes}
                        </p>
                      )}
                      <p className="mt-1.5 text-xs font-semibold text-amber-900">
                        আপনি এই আবেদনটি দেখতে, প্রিন্ট ও ডাউনলোড করতে পারবেন।
                        সম্পাদনা করা যাবে না; মুছে ফেলার অনুরোধ করলে সুপার এডমিন
                        অনুমোদন দেওয়ার পর তা মুছে যাবে।
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(selectedApp)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E63946]/35 bg-white px-4 py-2 text-xs font-bold text-[#E63946] transition hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>ডিলিট অনুমোদন অনুরোধ পাঠান</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Application Audit History */}
              <div className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                  <Clock className="h-3.5 w-3.5 text-[#006A4E]" />
                  <span>এই আবেদনের অডিট ইতিহাস</span>
                </div>
                {selectedAppLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">কোনো লগ নেই।</p>
                ) : (
                  <ul className="space-y-1.5 text-xs">
                    {selectedAppLogs.map((l) => (
                      <li
                        key={l.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-slate-600"
                      >
                        <span>
                          <span className="font-bold text-[#0D1B16]">
                            {l.actor_name}:
                          </span>{" "}
                          {l.details}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">
                          {formatBengaliDate(l.created_at, { includeTime: true })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <NcpCardModal
        subject={cardSubject}
        onClose={() => setCardSubject(null)}
      />
    </div>
  );
}
