"use client";

import React, { useState, useTransition } from "react";
import {
  UserPlus,
  Shield,
  Ban,
  CheckCircle2,
  Trash2,
  KeyRound,
  X,
  Loader2,
  UserCog,
} from "lucide-react";
import type { AdminProfile, AdminRole } from "@/types/database";
import {
  createAdminUserAction,
  deleteAdminUserAction,
  updateAdminUserAction,
} from "@/app/actions/admin";
import { toBengaliDigits } from "@/lib/utils/bengali";

const ROLE_OPTIONS: Array<{
  value: AdminRole;
  label: string;
  defaultDesignation: string;
  description: string;
}> = [
  {
    value: "super_admin",
    label: "সুপার এডমিন",
    defaultDesignation: "সুপার এডমিন",
    description: "সকল ক্ষমতা + ব্যবহারকারী তৈরি, ব্লক ও ভূমিকা নিয়ন্ত্রণ",
  },
  {
    value: "admin",
    label: "এডমিন",
    defaultDesignation: "এডমিন",
    description:
      "সরাসরি প্রকাশ, কমিটি ও সেটিংস ব্যবস্থাপনা এবং দপ্তর/প্রচারের কাজ অনুমোদন",
  },
  {
    value: "office_secretary",
    label: "দপ্তর সম্পাদক",
    defaultDesignation: "দপ্তর সম্পাদক",
    description:
      "নোটিশ, কর্মসূচি, ঘোষণা টিকার ও নাগরিক বার্তা পরিচালনা (প্রকাশে এডমিন অনুমোদন প্রয়োজন)",
  },
  {
    value: "press_secretary",
    label: "প্রচার ও প্রকাশনা সম্পাদক",
    defaultDesignation: "প্রচার ও প্রকাশনা সম্পাদক",
    description:
      "সংবাদ, ফটো গ্যালারি ও ঘোষণা টিকার পরিচালনা (প্রকাশে এডমিন অনুমোদন প্রয়োজন)",
  },
];

function getRoleBadgeClass(role: AdminRole): string {
  switch (role) {
    case "super_admin":
      return "bg-[#E63946]/12 text-[#C81E2B] border border-[#E63946]/25";
    case "admin":
      return "bg-[#006A4E]/12 text-[#006A4E] border border-[#006A4E]/25";
    case "office_secretary":
      return "bg-sky-50 text-sky-800 border border-sky-200";
    case "press_secretary":
      return "bg-purple-50 text-purple-800 border border-purple-200";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200";
  }
}

export function UsersManagerClient({
  users,
  currentUserId,
}: {
  users: AdminProfile[];
  currentUserId: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<{
    username: string;
    full_name: string;
    designation: string;
    email: string;
    password: string;
    role: AdminRole;
    is_active: boolean;
  }>({
    username: "",
    full_name: "",
    designation: "দপ্তর সম্পাদক",
    email: "",
    password: "",
    role: "office_secretary",
    is_active: true,
  });

  const [editTarget, setEditTarget] = useState<AdminProfile | null>(null);
  const [editForm, setEditForm] = useState<{
    full_name: string;
    designation: string;
    role: AdminRole;
    is_active: boolean;
    new_password: string;
  }>({
    full_name: "",
    designation: "",
    role: "office_secretary",
    is_active: true,
    new_password: "",
  });

  const openEditModal = (u: AdminProfile) => {
    setEditTarget(u);
    setEditForm({
      full_name: u.full_name,
      designation: u.designation || "",
      role: u.role,
      is_active: u.is_active,
      new_password: "",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
            ব্যবহারকারী, পদবি ও ভূমিকা ব্যবস্থাপনা
          </h2>
          <p className="text-xs text-slate-600 sm:text-sm">
            মোট নিবন্ধিত প্যানেল ব্যবহারকারী: {toBengaliDigits(users.length)} জন •
            নতুন ইউজার তৈরি, রোল নির্ধারণ ও ব্লক/আনব্লক করুন
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setCreateOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#004D38]"
        >
          <UserPlus className="h-4 w-4" />
          <span>নতুন ব্যবহারকারী তৈরি করুন</span>
        </button>
      </div>

      {/* Role Guide Strip */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {ROLE_OPTIONS.map((r) => (
          <div
            key={r.value}
            className="rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs"
          >
            <span
              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${getRoleBadgeClass(
                r.value
              )}`}
            >
              {r.label}
            </span>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {r.description}
            </p>
          </div>
        ))}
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

      {/* Users List */}
      <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs">
        {users.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            কোনো ব্যবহারকারী পাওয়া যায়নি।
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {users.map((u) => {
              const isSelf = u.id === currentUserId;
              const roleMeta = ROLE_OPTIONS.find((r) => r.value === u.role);

              return (
                <div
                  key={u.id}
                  className={`flex flex-col gap-4 p-4 transition sm:flex-row sm:items-center sm:justify-between sm:p-5 ${
                    !u.is_active ? "bg-red-50/40" : "hover:bg-[#F4F8F6]/60"
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-[#0D1B16]">
                        {u.full_name}
                      </span>
                      {u.designation && (
                        <span className="rounded-md bg-[#006A4E]/10 px-2 py-0.5 text-xs font-bold text-[#004D38]">
                          {u.designation}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${getRoleBadgeClass(
                          u.role
                        )}`}
                      >
                        {roleMeta?.label ?? u.role}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          u.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-[#E63946] text-white"
                        }`}
                      >
                        {u.is_active ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            <span>সক্রিয়</span>
                          </>
                        ) : (
                          <>
                            <Ban className="h-3 w-3" />
                            <span>ব্লক / নিষ্ক্রিয়</span>
                          </>
                        )}
                      </span>
                      {isSelf && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                          আপনি
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      {u.username && (
                        <span>
                          ইউজারনেম:{" "}
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-[#0D1B16]">
                            {u.username}
                          </code>
                        </span>
                      )}
                      <span>ইমেইল: {u.email}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <select
                      aria-label={`${u.full_name} এর ভূমিকা`}
                      value={u.role}
                      disabled={isPending || isSelf}
                      onChange={(e) => {
                        const newRole = e.target.value as AdminRole;
                        startTransition(async () => {
                          const res = await updateAdminUserAction({
                            id: u.id,
                            role: newRole,
                            is_active: u.is_active,
                          });
                          setFeedback({ ok: res.success, msg: res.message });
                        });
                      }}
                      className="rounded-lg border border-[#DBE7E1] bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={isPending || isSelf}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await updateAdminUserAction({
                            id: u.id,
                            role: u.role,
                            is_active: !u.is_active,
                          });
                          setFeedback({ ok: res.success, msg: res.message });
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-40 ${
                        u.is_active
                          ? "bg-amber-50 text-amber-900 hover:bg-amber-100"
                          : "bg-emerald-600 text-white hover:bg-emerald-700"
                      }`}
                    >
                      <Ban className="h-3.5 w-3.5" />
                      <span>{u.is_active ? "ব্লক / নিষ্ক্রিয়" : "সক্রিয় করুন"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E]/10 px-2.5 py-1.5 text-xs font-bold text-[#006A4E] hover:bg-[#006A4E] hover:text-white"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>সম্পাদনা / পাসওয়ার্ড</span>
                    </button>

                    {!isSelf && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (
                            !window.confirm(
                              `আপনি কি "${u.full_name}" কে স্থায়ীভাবে মুছে ফেলতে চান?`
                            )
                          ) {
                            return;
                          }
                          startTransition(async () => {
                            const res = await deleteAdminUserAction(u.id);
                            setFeedback({ ok: res.success, msg: res.message });
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-[#E63946] hover:bg-[#E63946] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>মুছুন</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <UserCog className="h-5 w-5 text-[#006A4E]" />
                <h3 className="text-lg font-bold text-[#0D1B16]">
                  নতুন ব্যবহারকারী তৈরি করুন
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg bg-slate-100 p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await createAdminUserAction(createForm);
                  setFeedback({ ok: res.success, msg: res.message });
                  if (res.success) {
                    setCreateOpen(false);
                    setCreateForm({
                      username: "",
                      full_name: "",
                      designation: "দপ্তর সম্পাদক",
                      email: "",
                      password: "",
                      role: "office_secretary",
                      is_active: true,
                    });
                  }
                });
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-bold">
                  ভূমিকা (Role) <span className="text-[#E63946]">*</span>
                </label>
                <select
                  value={createForm.role}
                  onChange={(e) => {
                    const role = e.target.value as AdminRole;
                    const opt = ROLE_OPTIONS.find((r) => r.value === role);
                    setCreateForm({
                      ...createForm,
                      role,
                      designation: opt?.defaultDesignation ?? "",
                    });
                  }}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2.5 text-sm font-semibold"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    পূর্ণ নাম <span className="text-[#E63946]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.full_name}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, full_name: e.target.value })
                    }
                    placeholder="যেমন: মোঃ ফয়সাল"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    পদবি (ড্যাশবোর্ডে দেখাবে) <span className="text-[#E63946]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.designation}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        designation: e.target.value,
                      })
                    }
                    placeholder="যেমন: দপ্তর সম্পাদক"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    ইউজারনেম (Case-Sensitive) <span className="text-[#E63946]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.username}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, username: e.target.value })
                    }
                    placeholder="যেমন: FoysalDaptor"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) <span className="text-[#E63946]">*</span>
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={createForm.password}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, password: e.target.value })
                    }
                    placeholder="••••••"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">
                  ইমেইল (ঐচ্ছিক)
                </label>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, email: e.target.value })
                  }
                  placeholder="user@ncp-bakalia.com"
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={createForm.is_active}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, is_active: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#006A4E]"
                />
                <span>তৈরির সাথে সাথে সক্রিয় রাখুন</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2 text-sm font-bold text-white"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>ব্যবহারকারী তৈরি করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Password Reset Modal */}
      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-[#006A4E]" />
                <h3 className="text-lg font-bold text-[#0D1B16]">
                  ব্যবহারকারী সম্পাদনা
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-lg bg-slate-100 p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await updateAdminUserAction({
                    id: editTarget.id,
                    ...editForm,
                  });
                  setFeedback({ ok: res.success, msg: res.message });
                  if (res.success) setEditTarget(null);
                });
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-bold">পূর্ণ নাম</label>
                <input
                  type="text"
                  required
                  value={editForm.full_name}
                  onChange={(e) =>
                    setEditForm({ ...editForm, full_name: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">পদবি</label>
                <input
                  type="text"
                  required
                  value={editForm.designation}
                  onChange={(e) =>
                    setEditForm({ ...editForm, designation: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">ভূমিকা</label>
                <select
                  disabled={editTarget.id === currentUserId}
                  value={editForm.role}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      role: e.target.value as AdminRole,
                    })
                  }
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-sm disabled:opacity-60"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">
                  নতুন পাসওয়ার্ড (পরিবর্তন করতে চাইলে দিন)
                </label>
                <input
                  type="password"
                  value={editForm.new_password}
                  onChange={(e) =>
                    setEditForm({ ...editForm, new_password: e.target.value })
                  }
                  placeholder="খালি রাখলে আগের পাসওয়ার্ড থাকবে"
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
              </div>

              {editTarget.id !== currentUserId && (
                <label className="inline-flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={editForm.is_active}
                    onChange={(e) =>
                      setEditForm({ ...editForm, is_active: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#006A4E]"
                  />
                  <span>অ্যাকাউন্ট সক্রিয় (আনব্লক) রাখুন</span>
                </label>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2 text-sm font-bold text-white"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>আপডেট করুন</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
