"use client";

import React, { useMemo, useState, useTransition } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Users,
  X,
  Loader2,
  Upload,
  Camera,
  CreditCard,
  Search,
} from "lucide-react";
import type { CommitteeMember } from "@/types/database";
import {
  bulkImportMembersAction,
  deleteMemberAction,
  reorderMemberOrderAction,
  updateMemberPhotoAction,
  upsertMemberAction,
} from "@/app/actions/admin";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import {
  NcpCardModal,
  type AdminCardSubject,
} from "@/components/admin/NcpCardModal";
import { SmartImage } from "@/components/ui/SmartImage";
import { uploadFileToCloudinary } from "@/lib/cloudinary/client-upload";
import { DEFAULT_SITE_URL } from "@/lib/seo/site";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";

interface MemberFormState {
  id?: string;
  full_name: string;
  designation: string;
  designation_group: string;
  unit_name: string;
  photo_url: string;
  bio: string;
  phone: string;
  email: string;
  facebook_url: string;
  display_order: number;
  is_active: boolean;
}

const EMPTY_MEMBER = (nextOrder: number): MemberFormState => ({
  full_name: "",
  designation: "",
  designation_group: "কার্যনির্বাহী কমিটি",
  unit_name: "",
  photo_url: "",
  bio: "",
  phone: "",
  email: "",
  facebook_url: "",
  display_order: nextOrder,
  is_active: true,
});

export function MembersManagerClient({
  members,
}: {
  members: CommitteeMember[];
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const [isPending, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadingMemberId, setUploadingMemberId] = useState<string | null>(null);
  const [cardSubject, setCardSubject] = useState<AdminCardSubject | null>(null);
  const [form, setForm] = useState<MemberFormState>(() =>
    EMPTY_MEMBER(members.length + 1)
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  const isFiltered = searchQuery.trim().length > 0;
  const visibleMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.full_name.toLowerCase().includes(q) ||
        m.designation.toLowerCase().includes(q) ||
        (m.unit_name ?? "").toLowerCase().includes(q) ||
        (m.phone ?? "").toLowerCase().includes(q)
    );
  }, [members, searchQuery]);

  const handleQuickPhotoUpload = async (
    member: CommitteeMember,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setFeedback(null);
    setUploadingMemberId(member.id);
    try {
      const { secureUrl } = await uploadFileToCloudinary(file, {
        folder: "members",
        normalizePortrait: true,
      });
      const res = await updateMemberPhotoAction(member.id, secureUrl);
      setFeedback({ ok: res.success, msg: `${member.full_name}: ${res.message}` });
    } catch (err) {
      setFeedback({
        ok: false,
        msg:
          err instanceof Error
            ? err.message
            : "ছবি আপলোড করতে সমস্যা হয়েছে।",
      });
    } finally {
      setUploadingMemberId(null);
    }
  };

  const openCreate = () => {
    setForm(EMPTY_MEMBER(members.length + 1));
    setFeedback(null);
    setModalOpen(true);
  };

  const openEdit = (m: CommitteeMember) => {
    setForm({
      id: m.id,
      full_name: m.full_name,
      designation: m.designation,
      designation_group: m.designation_group,
      unit_name: m.unit_name ?? "",
      photo_url: m.photo_url ?? "",
      bio: m.bio ?? "",
      phone: m.phone ?? "",
      email: m.email ?? "",
      facebook_url: m.facebook_url ?? "",
      display_order: m.display_order,
      is_active: m.is_active,
    });
    setFeedback(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertMemberAction(form);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) setModalOpen(false);
    });
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= members.length) return;
    const reordered = [...members];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    startTransition(async () => {
      const res = await reorderMemberOrderAction(reordered.map((m) => m.id));
      setFeedback({ ok: res.success, msg: res.message });
    });
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("এই সদস্যকে তালিকা থেকে অপসারণ করতে চান?")) return;
    startTransition(async () => {
      const res = await deleteMemberAction(id);
      setFeedback({ ok: res.success, msg: res.message });
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
            {isEn
              ? "Committee Members & Leadership"
              : "কমিটি সদস্য ও নেতৃত্ব ব্যবস্থাপনা"}
          </h2>
          <p className="text-xs text-slate-600 sm:text-sm">
            {isEn
              ? `Total: ${fmt(members.length)} members • Use arrow buttons to reorder`
              : `মোট সদস্য: ${fmt(members.length)} জন • তীর বাটনে ক্লিক করে ক্রম পরিবর্তন করুন`}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              setBulkText("");
              setFeedback(null);
              setBulkOpen(true);
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#006A4E] bg-white px-4 py-2.5 text-sm font-bold text-[#006A4E] transition hover:bg-[#006A4E]/10 sm:w-auto"
          >
            <Upload className="h-4 w-4" />
            <span>{isEn ? "Bulk Import Members" : "একাধিক সদস্য ইমপোর্ট"}</span>
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#004D38] sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            <span>{isEn ? "Add Member" : "নতুন সদস্য যোগ করুন"}</span>
          </button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            isEn
              ? "Search member (name, designation, phone, ward)..."
              : "সদস্য খুঁজুন (নাম, পদবি, মোবাইল বা ওয়ার্ড)..."
          }
          aria-label={isEn ? "Search members" : "সদস্য তালিকা খুঁজুন"}
          className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2.5 pl-10 pr-4 text-sm text-[#0D1B16] placeholder:text-slate-400 focus:border-[#006A4E] focus:outline-hidden"
        />
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs">
        {visibleMembers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {members.length === 0
              ? isEn
                ? "No committee members added yet."
                : "কোনো কমিটি সদস্য যুক্ত করা হয়নি।"
              : isEn
                ? "No matching members found."
                : "আপনার অনুসন্ধানের সাথে কোনো সদস্য মেলেনি।"}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleMembers.map((member, index) => {
              const isUploadingThis = uploadingMemberId === member.id;
              return (
                <div
                  key={member.id}
                  className="flex flex-col gap-4 p-4 transition hover:bg-[#F4F8F6]/60 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                >
                  <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        disabled={isPending || isFiltered || index === 0}
                        onClick={() => handleMove(index, -1)}
                        aria-label="উপরে নিন"
                        className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-[#006A4E] hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={
                          isPending ||
                          isFiltered ||
                          index === visibleMembers.length - 1
                        }
                        onClick={() => handleMove(index, 1)}
                        aria-label="নিচে নিন"
                        className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-[#006A4E] hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[#DBE7E1] bg-[#F4F8F6]">
                      {member.photo_url ? (
                        <SmartImage
                          src={member.photo_url}
                          alt={member.full_name}
                          fill
                          sizes="56px"
                          className="object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#006A4E]">
                          <Users className="h-6 w-6" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">
                          #{toBengaliDigits(member.display_order || index + 1)}
                        </span>
                        <h3 className="text-base font-bold text-[#0D1B16]">
                          {member.full_name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            const origin = DEFAULT_SITE_URL;
                            setCardSubject({
                              kind: "leader",
                              defaultStyle: "visiting_card",
                              person: {
                                fullName: member.full_name,
                                designation: member.designation,
                                unitLabel:
                                  member.unit_name ||
                                  member.designation_group ||
                                  "বাকলিয়া থানা কমিটি",
                                memberId: `NCP-L${String(member.display_order || index + 1).padStart(2, "0")}`,
                                photoUrl: member.photo_url,
                                phone: member.phone,
                                email: member.email,
                                badgeLabel: "কমিটি নেতৃত্ব",
                                dateLabel: "বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর",
                                qrUrl: `${origin}/verify/${encodeURIComponent(
                                  `NCP-L${String(member.display_order || index + 1).padStart(2, "0")}`
                                )}?ref=${encodeURIComponent(member.id)}`,
                                qrLabel: "QR যাচাইযোগ্য",
                              },
                            });
                          }}
                          title="ভিজিটিং কার্ড / আইডি কার্ড তৈরি ও ডাউনলোড"
                          className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 transition hover:bg-amber-100"
                        >
                          <CreditCard className="h-3 w-3 text-[#006A4E]" />
                          <span>আইডি / ভিজিটিং কার্ড</span>
                        </button>
                        {!member.is_active && (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            নিষ্ক্রিয়
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#E63946]">
                          {member.designation}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-[#006A4E]">
                          {member.designation_group}
                        </span>
                        {member.unit_name && (
                          <>
                            <span className="text-slate-400">•</span>
                            <span className="text-slate-600">
                              {member.unit_name}
                            </span>
                          </>
                        )}
                        {member.phone && (
                          <>
                            <span className="text-slate-400">•</span>
                            <span className="font-mono text-slate-600">
                              {member.phone}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#006A4E]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#004D38] transition hover:border-[#006A4E] hover:bg-[#F4F8F6]">
                      {isUploadingThis ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#006A4E]" />
                          <span>আপলোড হচ্ছে...</span>
                        </>
                      ) : (
                        <>
                          <Camera className="h-3.5 w-3.5 text-[#006A4E]" />
                          <span>
                            {member.photo_url ? "ছবি বদলান" : "ছবি আপলোড"}
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isPending || uploadingMemberId !== null}
                        onChange={(e) => handleQuickPhotoUpload(member, e)}
                        className="sr-only"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => openEdit(member)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E]/10 px-3 py-1.5 text-xs font-bold text-[#006A4E] hover:bg-[#006A4E] hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>সম্পাদনা</span>
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(member.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-[#E63946] hover:bg-[#E63946] hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>মুছুন</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 backdrop-blur-xs sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-8">
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-xl font-bold text-[#0D1B16]">
                {form.id ? "সদস্যের তথ্য সম্পাদনা" : "নতুন কমিটি সদস্য যোগ"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg bg-slate-100 p-2 text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold sm:text-sm">
                    পূর্ণ নাম <span className="text-[#E63946]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.full_name}
                    onChange={(e) =>
                      setForm({ ...form, full_name: e.target.value })
                    }
                    placeholder="সদস্যের পূর্ণ নাম"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold sm:text-sm">
                    পদবি <span className="text-[#E63946]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.designation}
                    onChange={(e) =>
                      setForm({ ...form, designation: e.target.value })
                    }
                    placeholder="যেমন: আহ্বায়ক / যুগ্ম আহ্বায়ক / সদস্য সচিব"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold sm:text-sm">
                    সাংগঠনিক স্তর
                  </label>
                  <input
                    type="text"
                    value={form.designation_group}
                    onChange={(e) =>
                      setForm({ ...form, designation_group: e.target.value })
                    }
                    placeholder="শীর্ষ নেতৃত্ব / কার্যনির্বাহী কমিটি"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold sm:text-sm">
                    ওয়ার্ড / ইউনিট
                  </label>
                  <input
                    type="text"
                    value={form.unit_name}
                    onChange={(e) =>
                      setForm({ ...form, unit_name: e.target.value })
                    }
                    placeholder="যেমন: ১৮নং পূর্ব বাকলিয়া"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold sm:text-sm">
                    ক্রম নম্বর (Order)
                  </label>
                  <input
                    type="number"
                    value={form.display_order}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        display_order: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>
              </div>

              <ImageUploadField
                label="সদস্যের ছবি"
                folder="members"
                value={form.photo_url}
                onChange={(url) => setForm({ ...form, photo_url: url })}
              />

              <div>
                <label className="mb-1 block text-xs font-bold sm:text-sm">
                  সংক্ষিপ্ত পরিচিতি (ঐচ্ছিক)
                </label>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold sm:text-sm">
                    মোবাইল নম্বর (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold sm:text-sm">
                    ইমেইল (ঐচ্ছিক)
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold sm:text-sm">
                    ফেসবুক প্রোফাইল URL
                  </label>
                  <input
                    type="url"
                    value={form.facebook_url}
                    onChange={(e) =>
                      setForm({ ...form, facebook_url: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
                  />
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm({ ...form, is_active: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#006A4E]"
                />
                <span>ওয়েবসাইটে সক্রিয় সদস্য হিসেবে প্রদর্শন করুন</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#004D38]"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>সংরক্ষণ করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {bulkOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 backdrop-blur-xs sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-7">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-[#0D1B16]">
                একাধিক সদস্য ইমপোর্ট করুন
              </h3>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="rounded-lg bg-slate-100 p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = bulkText
                  .split(/\r?\n/)
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line) => {
                    const parts = line.split("|").map((p) => p.trim());
                    return {
                      full_name: parts[0] ?? "",
                      designation: parts[1] ?? "",
                      phone: parts[2] ?? "",
                      unit_name: parts[3] ?? "",
                      display_order: parts[4] ? Number(parts[4]) || undefined : undefined,
                    };
                  });

                startTransition(async () => {
                  const res = await bulkImportMembersAction(parsed);
                  setFeedback({ ok: res.success, msg: res.message });
                  if (res.success) setBulkOpen(false);
                });
              }}
              className="space-y-4"
            >
              <p className="text-xs leading-relaxed text-slate-600">
                প্রতি লাইনে একজন সদস্যের তথ্য লিখুন (ফরম্যাট:{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">
                  নাম | পদবি | মোবাইল (ঐচ্ছিক) | ওয়ার্ড (ঐচ্ছিক) | ক্রম (ঐচ্ছিক)
                </code>
                ):
              </p>

              <textarea
                rows={8}
                required
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={"কারিমুল কাওসার | সাংগঠনিক সম্পাদক | | | 21\nআব্দুর রহিম | সদস্য | 018XXXXXXXX | ১৮ নং ওয়ার্ড | 22"}
                className="w-full rounded-xl border border-[#DBE7E1] px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:outline-hidden"
              />

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2 text-sm font-bold text-white"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>ইমপোর্ট করুন</span>
                </button>
              </div>
            </form>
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
