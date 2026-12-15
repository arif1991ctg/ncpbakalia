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
  CheckSquare,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";
import type { AdminProfile, AdminRole } from "@/types/database";
import {
  ADMIN_PERMISSION_LIST,
  ALL_TRUE_PERMISSIONS,
  ROLE_META_OPTIONS,
  getDefaultPermissionsForRole,
  resolveUserPermissions,
  type AdminPermissionKey,
  type AdminPermissions,
} from "@/lib/auth/permissions";
import {
  checkUsernameAvailabilityAction,
  createAdminUserAction,
  deleteAdminUserAction,
  updateAdminUserAction,
} from "@/app/actions/admin";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { UserAvatar } from "@/components/ui/UserAvatar";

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

function PermissionTickGrid({
  permissions,
  disabled,
  showDescriptions = false,
  onToggle,
}: {
  permissions: AdminPermissions;
  disabled?: boolean;
  showDescriptions?: boolean;
  onToggle: (key: AdminPermissionKey, checked: boolean) => void;
}) {
  return (
    <div
      className={`grid gap-2 ${
        showDescriptions
          ? "sm:grid-cols-2"
          : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
      }`}
    >
      {ADMIN_PERMISSION_LIST.map((item) => {
        const superOnly =
          item.key === "approve_publish" || item.key === "users";
        const checked = superOnly ? false : Boolean(permissions[item.key]);
        const itemDisabled = disabled || superOnly;
        return (
          <label
            key={item.key}
            className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs transition ${
              itemDisabled ? "cursor-not-allowed opacity-65" : "cursor-pointer"
            } ${
              checked
                ? "border-[#006A4E]/45 bg-[#006A4E]/8 text-[#004D38]"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            }`}
          >
            <input
              type="checkbox"
              checked={disabled && superOnly ? Boolean(permissions[item.key]) : checked}
              disabled={itemDisabled}
              onChange={(e) => onToggle(item.key, e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#006A4E]"
            />
            <span className="min-w-0 leading-snug">
              <span className="block font-bold">
                {item.label}
                {superOnly && " (শুধু সুপার এডমিন)"}
              </span>
              {showDescriptions && (
                <span className="mt-0.5 block text-[11px] font-normal text-slate-500">
                  {item.description}
                </span>
              )}
            </span>
          </label>
        );
      })}
    </div>
  );
}

function PermissionTickPanel({
  title,
  role,
  permissions,
  onChange,
}: {
  title: string;
  role: AdminRole;
  permissions: AdminPermissions;
  onChange: (next: AdminPermissions) => void;
}) {
  return (
    <div className="space-y-2 rounded-2xl border border-[#DBE7E1] bg-[#F4F8F6] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#004D38]">{title}</span>
        {role !== "super_admin" && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...ALL_TRUE_PERMISSIONS })}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-bold text-[#006A4E] shadow-2xs"
            >
              সব টিক দিন
            </button>
            <button
              type="button"
              onClick={() => onChange(getDefaultPermissionsForRole(role))}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-bold text-slate-600 shadow-2xs"
            >
              রোল ডিফল্ট
            </button>
          </div>
        )}
      </div>

      <PermissionTickGrid
        permissions={permissions}
        disabled={role === "super_admin"}
        showDescriptions
        onToggle={(permKey, checked) =>
          onChange({
            ...permissions,
            [permKey]: checked,
          })
        }
      />
    </div>
  );
}

export function UsersManagerClient({
  users,
  currentUserId,
  currentUserRole,
}: {
  users: AdminProfile[];
  currentUserId: string;
  currentUserRole: AdminRole;
}) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  const isCurrentSuperAdmin = currentUserRole === "super_admin";
  const assignableRoles = ROLE_META_OPTIONS.filter(
    (r) => isCurrentSuperAdmin || r.value !== "super_admin"
  );

  const [revealedPasswords, setRevealedPasswords] = useState<
    Record<string, boolean>
  >({});
  const [showCreatePass, setShowCreatePass] = useState(false);
  const [showEditPass, setShowEditPass] = useState(false);
  const [createUsernameStatus, setCreateUsernameStatus] = useState<{
    available: boolean;
    message: string;
  } | null>(null);
  const [editUsernameStatus, setEditUsernameStatus] = useState<{
    available: boolean;
    message: string;
  } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<{
    username: string;
    full_name: string;
    designation: string;
    email: string;
    password: string;
    role: AdminRole;
    photo_url: string;
    is_active: boolean;
    permissions: AdminPermissions;
  }>({
    username: "",
    full_name: "",
    designation: "দপ্তর সম্পাদক",
    email: "",
    password: "",
    role: "office_secretary",
    photo_url: "",
    is_active: true,
    permissions: getDefaultPermissionsForRole("office_secretary"),
  });

  const [editTarget, setEditTarget] = useState<AdminProfile | null>(null);
  const [editForm, setEditForm] = useState<{
    username: string;
    full_name: string;
    designation: string;
    role: AdminRole;
    photo_url: string;
    is_active: boolean;
    new_password: string;
    permissions: AdminPermissions;
  }>({
    username: "",
    full_name: "",
    designation: "",
    role: "office_secretary",
    photo_url: "",
    is_active: true,
    new_password: "",
    permissions: getDefaultPermissionsForRole("office_secretary"),
  });

  const openEditModal = (u: AdminProfile) => {
    setEditTarget(u);
    setEditUsernameStatus(null);
    setShowEditPass(false);
    setEditForm({
      username: u.username ?? "",
      full_name: u.full_name,
      designation: u.designation || "",
      role: u.role,
      photo_url: u.photo_url ?? "",
      is_active: u.is_active,
      new_password: "",
      permissions: resolveUserPermissions(u.role, u.permissions),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
            ব্যবহারকারী, ভূমিকা ও টিক-মার্ক অনুমতি ব্যবস্থাপনা
          </h2>
          <p className="text-xs text-slate-600 sm:text-sm">
            মোট নিবন্ধিত লগইন ইউজার: {toBengaliDigits(users.length)} জন •
            যেকোনো ইউজারের ভূমিকা নির্ধারণ করুন এবং কোন কোন কাজ করতে পারবেন তা{" "}
            <strong>টিক (✓) বা আনটিক</strong> করে দিন
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setCreateOpen(true);
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#004D38] sm:w-auto"
        >
          <UserPlus className="h-4 w-4" />
          <span>নতুন ব্যবহারকারী তৈরি করুন</span>
        </button>
      </div>

      {/* Role Guide Strip: compact horizontal strip on mobile so User cards stay above the fold */}
      <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible sm:pb-0 xl:grid-cols-5">
        {ROLE_META_OPTIONS.map((r) => (
          <div
            key={r.value}
            className="min-w-[225px] shrink-0 snap-start rounded-2xl border border-[#DBE7E1] bg-white p-3.5 shadow-xs sm:min-w-0 sm:p-4"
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
      <div className="space-y-4">
        {users.length === 0 ? (
          <div className="rounded-2xl border border-[#DBE7E1] bg-white p-10 text-center text-sm text-slate-500">
            কোনো ব্যবহারকারী পাওয়া যায়নি।
          </div>
        ) : (
          users.map((u) => {
            const isSelf = u.id === currentUserId;
            const roleMeta = ROLE_META_OPTIONS.find((r) => r.value === u.role);
            const targetIsSuper = u.role === "super_admin";
            const lockedByHierarchy = targetIsSuper && !isCurrentSuperAdmin;
            const resolvedPermissions = resolveUserPermissions(
              u.role,
              u.permissions
            );

            return (
              <div
                key={u.id}
                className={`rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs transition sm:p-5 ${
                  !u.is_active ? "border-red-200 bg-red-50/35" : ""
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <UserAvatar
                      src={u.photo_url}
                      name={u.full_name}
                      size="lg"
                      showOnlineDot={u.is_active}
                    />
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
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <select
                      aria-label={`${u.full_name} এর ভূমিকা`}
                      value={u.role}
                      disabled={isPending || isSelf || lockedByHierarchy}
                      onChange={(e) => {
                        const newRole = e.target.value as AdminRole;
                        startTransition(async () => {
                          const res = await updateAdminUserAction({
                            id: u.id,
                            role: newRole,
                            is_active: u.is_active,
                            permissions: getDefaultPermissionsForRole(newRole),
                          });
                          setFeedback({ ok: res.success, msg: res.message });
                        });
                      }}
                      className="rounded-lg border border-[#DBE7E1] bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                    >
                      {ROLE_META_OPTIONS.filter(
                        (opt) =>
                          isCurrentSuperAdmin ||
                          opt.value !== "super_admin" ||
                          opt.value === u.role
                      ).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    {/* Active Tick-Mark Box */}
                    <label
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                        isSelf || lockedByHierarchy
                          ? "cursor-not-allowed opacity-50"
                          : "cursor-pointer"
                      } ${
                        u.is_active
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : "border-red-200 bg-red-50 text-red-800"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={u.is_active}
                        disabled={isPending || isSelf || lockedByHierarchy}
                        onChange={(e) => {
                          const nextActive = e.target.checked;
                          startTransition(async () => {
                            const res = await updateAdminUserAction({
                              id: u.id,
                              role: u.role,
                              is_active: nextActive,
                              permissions: resolvedPermissions,
                            });
                            setFeedback({ ok: res.success, msg: res.message });
                          });
                        }}
                        className="h-3.5 w-3.5 rounded accent-[#006A4E]"
                      />
                      <span>সক্রিয় লগইন</span>
                    </label>

                    {!lockedByHierarchy && (
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E]/10 px-2.5 py-1.5 text-xs font-bold text-[#006A4E] hover:bg-[#006A4E] hover:text-white"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>সম্পাদনা / পাসওয়ার্ড</span>
                      </button>
                    )}

                    {!isSelf && !lockedByHierarchy && (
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

                {/* Super Admin Force Credential View Strip */}
                {isCurrentSuperAdmin && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#DBE7E1] bg-[#F4F8F6] px-3.5 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#004D38]">
                        <Lock className="h-3.5 w-3.5 text-[#006A4E]" />
                        <span>লগইন তথ্য (সুপার এডমিন):</span>
                      </span>
                      <span>
                        ইউজারনেম:{" "}
                        <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-[#0D1B16] ring-1 ring-slate-200">
                          {u.username || "—"}
                        </code>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span>পাসওয়ার্ড:</span>
                        <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-[#0D1B16] ring-1 ring-slate-200">
                          {revealedPasswords[u.id]
                            ? u.viewable_password ||
                              "লগইন করলে বা ফোর্স সেট করলে দেখা যাবে"
                            : u.viewable_password
                              ? "••••••••"
                              : "সংরক্ষিত নয়"}
                        </code>
                        {u.viewable_password && (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedPasswords((prev) => ({
                                ...prev,
                                [u.id]: !prev[u.id],
                              }))
                            }
                            aria-label={
                              revealedPasswords[u.id]
                                ? "পাসওয়ার্ড লুকান"
                                : "পাসওয়ার্ড দেখুন"
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-[#006A4E]/25 bg-white px-2 py-0.5 text-[11px] font-bold text-[#006A4E] hover:bg-[#006A4E] hover:text-white"
                          >
                            {revealedPasswords[u.id] ? (
                              <>
                                <EyeOff className="h-3 w-3" />
                                <span>লুকান</span>
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" />
                                <span>দেখুন</span>
                              </>
                            )}
                          </button>
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#004D38]"
                    >
                      <KeyRound className="h-3 w-3" />
                      <span>ফোর্স পরিবর্তন (ID / পাসওয়ার্ড)</span>
                    </button>
                  </div>
                )}

                {/* Inline Tick / Untick Permissions Grid */}
                <div className="mt-4 border-t border-slate-100 pt-3.5">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#004D38]">
                      <CheckSquare className="h-3.5 w-3.5 text-[#006A4E]" />
                      <span>
                        অনুমতি (টিক ✓ / আনটিক):{" "}
                        {targetIsSuper
                          ? "সুপার এডমিন সর্বদা সকল ক্ষমতা পান"
                          : "যেকোনো বক্সে টিক বা আনটিক করলে সাথে সাথে কার্যকর হবে"}
                      </span>
                    </span>
                  </div>

                  <PermissionTickGrid
                    permissions={resolvedPermissions}
                    disabled={isPending || targetIsSuper || lockedByHierarchy}
                    onToggle={(permKey, checked) => {
                      const nextPerms: AdminPermissions = {
                        ...resolvedPermissions,
                        [permKey]: checked,
                      };
                      startTransition(async () => {
                        const res = await updateAdminUserAction({
                          id: u.id,
                          role: u.role,
                          is_active: u.is_active,
                          permissions: nextPerms,
                        });
                        setFeedback({ ok: res.success, msg: res.message });
                      });
                    }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 backdrop-blur-xs sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <UserCog className="h-5 w-5 text-[#006A4E]" />
                <h3 className="text-lg font-bold text-[#0D1B16]">
                  নতুন ব্যবহারকারী তৈরি ও অনুমতি নির্ধারণ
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
                      photo_url: "",
                      is_active: true,
                      permissions:
                        getDefaultPermissionsForRole("office_secretary"),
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
                    const opt = ROLE_META_OPTIONS.find((r) => r.value === role);
                    setCreateForm({
                      ...createForm,
                      role,
                      designation: opt?.defaultDesignation ?? "",
                      permissions: getDefaultPermissionsForRole(role),
                    });
                  }}
                  className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2.5 text-sm font-semibold"
                >
                  {assignableRoles.map((opt) => (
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
                    onChange={(e) => {
                      setCreateForm({ ...createForm, username: e.target.value });
                      setCreateUsernameStatus(null);
                    }}
                    onBlur={async (e) => {
                      const val = e.target.value.trim();
                      if (!val) return;
                      const st = await checkUsernameAvailabilityAction(
                        val,
                        "__new__"
                      );
                      setCreateUsernameStatus(st);
                    }}
                    placeholder="যেমন: FoysalDaptor"
                    className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 font-mono text-sm"
                  />
                  {createUsernameStatus && (
                    <p
                      className={`mt-1 text-[11px] font-semibold ${
                        createUsernameStatus.available
                          ? "text-[#006A4E]"
                          : "text-[#E63946]"
                      }`}
                    >
                      {createUsernameStatus.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">
                    পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) <span className="text-[#E63946]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showCreatePass ? "text" : "password"}
                      required
                      minLength={6}
                      value={createForm.password}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, password: e.target.value })
                      }
                      placeholder="••••••"
                      className="w-full rounded-xl border border-[#DBE7E1] py-2 pl-3 pr-9 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePass((v) => !v)}
                      aria-label={
                        showCreatePass ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-slate-100"
                    >
                      {showCreatePass ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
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

              <ImageUploadField
                label="প্রোফাইল ছবি (টপ-রাইটে গোল ছবি হিসেবে দেখাবে)"
                folder="profiles"
                value={createForm.photo_url}
                onChange={(url) =>
                  setCreateForm({ ...createForm, photo_url: url })
                }
              />

              <PermissionTickPanel
                title="কোন কোন বিভাগের অনুমতি থাকবে (টিক ✓ বা আনটিক করুন)"
                role={createForm.role}
                permissions={createForm.permissions}
                onChange={(next) =>
                  setCreateForm({ ...createForm, permissions: next })
                }
              />

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={createForm.is_active}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, is_active: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#006A4E]"
                />
                <span>তৈরির সাথে সাথে সক্রিয় (লগইন অনুমোদিত) রাখুন</span>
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

      {/* Edit / Permissions / Password Reset Modal */}
      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 backdrop-blur-xs sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-[#006A4E]" />
                <h3 className="text-lg font-bold text-[#0D1B16]">
                  ব্যবহারকারী ও অনুমতি সম্পাদনা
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
                  const payloadToSend = isCurrentSuperAdmin
                    ? { id: editTarget.id, ...editForm }
                    : {
                        id: editTarget.id,
                        full_name: editForm.full_name,
                        designation: editForm.designation,
                        role: editForm.role,
                        photo_url: editForm.photo_url,
                        is_active: editForm.is_active,
                        new_password: editForm.new_password,
                        permissions: editForm.permissions,
                      };
                  const res = await updateAdminUserAction(payloadToSend);
                  setFeedback({ ok: res.success, msg: res.message });
                  if (res.success) setEditTarget(null);
                });
              }}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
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
              </div>

              {isCurrentSuperAdmin && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
                  <div className="text-xs font-bold text-amber-950">
                    সুপার এডমিন ফোর্স ক্রেডেনশিয়াল নিয়ন্ত্রণ (User ID ও পাসওয়ার্ড)
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold">
                        ইউজারনেম / User ID (Case-Sensitive)
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={editForm.username}
                        onChange={(e) => {
                          setEditForm({ ...editForm, username: e.target.value });
                          setEditUsernameStatus(null);
                        }}
                        onBlur={async (e) => {
                          const val = e.target.value.trim();
                          if (!val || val === (editTarget.username ?? "")) {
                            setEditUsernameStatus(null);
                            return;
                          }
                          const st = await checkUsernameAvailabilityAction(
                            val,
                            editTarget.id
                          );
                          setEditUsernameStatus(st);
                        }}
                        className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 font-mono text-sm"
                      />
                      {editUsernameStatus && (
                        <p
                          className={`mt-1 text-[11px] font-semibold ${
                            editUsernameStatus.available
                              ? "text-[#006A4E]"
                              : "text-[#E63946]"
                          }`}
                        >
                          {editUsernameStatus.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold">
                        নতুন পাসওয়ার্ড (ফোর্স পরিবর্তন)
                      </label>
                      <div className="relative">
                        <input
                          type={showEditPass ? "text" : "password"}
                          minLength={6}
                          value={editForm.new_password}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              new_password: e.target.value,
                            })
                          }
                          placeholder={
                            editTarget.viewable_password
                              ? `বর্তমান: ${editTarget.viewable_password}`
                              : "খালি রাখলে আগের পাসওয়ার্ড থাকবে"
                          }
                          className="w-full rounded-xl border border-[#DBE7E1] bg-white py-2 pl-3 pr-9 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowEditPass((v) => !v)}
                          aria-label={
                            showEditPass ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-slate-100"
                        >
                          {showEditPass ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">ভূমিকা</label>
                  <select
                    disabled={editTarget.id === currentUserId}
                    value={editForm.role}
                    onChange={(e) => {
                      const nextRole = e.target.value as AdminRole;
                      setEditForm({
                        ...editForm,
                        role: nextRole,
                        permissions: getDefaultPermissionsForRole(nextRole),
                      });
                    }}
                    className="w-full rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-sm disabled:opacity-60"
                  >
                    {ROLE_META_OPTIONS.filter(
                      (opt) =>
                        isCurrentSuperAdmin ||
                        opt.value !== "super_admin" ||
                        opt.value === editTarget.role
                    ).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {!isCurrentSuperAdmin && (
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
                )}
              </div>

              <ImageUploadField
                label="ব্যবহারকারীর প্রোফাইল ছবি (গোল অবতার)"
                folder="profiles"
                value={editForm.photo_url}
                onChange={(url) =>
                  setEditForm({ ...editForm, photo_url: url })
                }
              />

              <PermissionTickPanel
                title="কাজের অনুমতি (টিক ✓ বা আনটিক করুন)"
                role={editForm.role}
                permissions={editForm.permissions}
                onChange={(next) =>
                  setEditForm({ ...editForm, permissions: next })
                }
              />

              {editTarget.id !== currentUserId && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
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
