"use client";

import React, { useState, useTransition } from "react";
import {
  UserPlus,
  Shield,
  Ban,
  CheckCircle2,
  KeyRound,
  X,
  Loader2,
  UserCog,
  CheckSquare,
  Eye,
  EyeOff,
  Lock,
  ChevronDown,
  Mail,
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
  updateAdminUserAction,
} from "@/app/actions/admin";
import { toBengaliDigits } from "@/lib/utils/bengali";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { UserAvatar } from "@/components/ui/UserAvatar";

function getRoleBadgeClass(role: AdminRole): string {
  switch (role) {
    case "super_admin":
      return "bg-[#E63946]/12 text-[#C81E2B] border border-[#E63946]/25";
    case "treasurer":
      return "bg-amber-50 text-amber-900 border border-amber-300";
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
  isEn = false,
  onToggle,
}: {
  permissions: AdminPermissions;
  disabled?: boolean;
  showDescriptions?: boolean;
  isEn?: boolean;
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
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs transition ${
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
              className="h-4 w-4 shrink-0 rounded accent-[#006A4E]"
            />
            <span className="min-w-0 leading-snug">
              <span className="block truncate font-bold">
                {isEn ? item.labelEn : item.label}
                {superOnly && (
                  <span className="ml-1 text-[10px] font-semibold text-red-700">
                    {isEn ? "(Super)" : "(সুপার)"}
                  </span>
                )}
              </span>
              {showDescriptions && (
                <span className="mt-0.5 block text-[10.5px] font-normal text-slate-500">
                  {isEn ? item.descriptionEn : item.description}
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
  isEn = false,
  onChange,
}: {
  title: string;
  role: AdminRole;
  permissions: AdminPermissions;
  isEn?: boolean;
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
              {isEn ? "Select All" : "সব টিক দিন"}
            </button>
            <button
              type="button"
              onClick={() => onChange(getDefaultPermissionsForRole(role))}
              className="rounded-md bg-white px-2 py-1 text-[11px] font-bold text-slate-600 shadow-2xs"
            >
              {isEn ? "Role Defaults" : "রোল ডিফল্ট"}
            </button>
          </div>
        )}
      </div>

      <PermissionTickGrid
        permissions={permissions}
        disabled={role === "super_admin"}
        showDescriptions
        isEn={isEn}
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
  // Strictly only one Super Admin allowed in the system
  const assignableRoles = ROLE_META_OPTIONS.filter(
    (r) => r.value !== "super_admin"
  );

  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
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
    email: string;
    role: AdminRole;
    photo_url: string;
    is_active: boolean;
    new_password: string;
    permissions: AdminPermissions;
  }>({
    username: "",
    full_name: "",
    designation: "",
    email: "",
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
      email: u.email ?? "",
      role: u.role,
      photo_url: u.photo_url ?? "",
      is_active: u.is_active,
      new_password: "",
      permissions: resolveUserPermissions(u.role, u.permissions),
    });
  };

  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const fmt = (n: number) => (isEn ? String(n) : toBengaliDigits(n));
  const activeCount = users.filter((u) => u.is_active).length;
  const blockedCount = users.length - activeCount;

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-extrabold text-[#0D1B16] sm:text-xl">
            {isEn ? "Users & Permissions" : "ব্যবহারকারী ও অনুমতি"}
          </h2>
          <span className="rounded-full bg-[#006A4E]/10 px-2.5 py-0.5 text-xs font-bold text-[#004D38]">
            {isEn ? `Total ${fmt(users.length)}` : `মোট ${fmt(users.length)}`}
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
            {isEn ? `Active ${fmt(activeCount)}` : `সক্রিয় ${fmt(activeCount)}`}
          </span>
          {blockedCount > 0 && (
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-[#C81E2B]">
              {isEn ? `Blocked ${fmt(blockedCount)}` : `ব্লক ${fmt(blockedCount)}`}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setCreateOpen(true);
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-4 py-2 text-sm font-bold text-white shadow-xs transition active:scale-[0.98] hover:bg-[#004D38] sm:w-auto"
        >
          <UserPlus className="h-4 w-4" />
          <span>{isEn ? "New User" : "নতুন ইউজার"}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold sm:text-sm ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Clean Accordion List: Name + Role only, click to expand full details & permissions */}
      <div className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs">
        {users.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            কোনো ব্যবহারকারী পাওয়া যায়নি।
          </div>
        ) : (
          <div className="divide-y divide-[#DBE7E1]/80">
            {users.map((u) => {
              const isSelf = u.id === currentUserId;
              const isExpanded = expandedUserId === u.id;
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
                  className={!u.is_active ? "bg-red-50/30" : ""}
                >
                  {/* Collapsed Row: Click name/row to expand */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedUserId((prev) => (prev === u.id ? null : u.id))
                    }
                    aria-expanded={isExpanded}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-left transition sm:px-5 sm:py-3.5 ${
                      isExpanded ? "bg-[#F4F8F6]" : "hover:bg-[#F9FBFA]"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <UserAvatar
                        src={u.photo_url}
                        name={u.full_name}
                        size="md"
                        showOnlineDot={u.is_active}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-[#0D1B16] sm:text-[15px]">
                            {u.full_name}
                          </span>
                          {isSelf && (
                            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                              {isEn ? "You" : "আপনি"}
                            </span>
                          )}
                          {!u.is_active && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#E63946] px-2 py-0.5 text-[10px] font-bold text-white">
                              <Ban className="h-2.5 w-2.5" />
                              <span>{isEn ? "Blocked" : "ব্লক"}</span>
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${getRoleBadgeClass(
                              u.role
                            )}`}
                          >
                            {(isEn ? roleMeta?.labelEn : roleMeta?.label) ?? u.role}
                          </span>
                          {u.designation &&
                            u.designation !== (roleMeta?.label ?? "") && (
                              <span className="truncate text-[11px] font-medium text-slate-500">
                                {u.designation}
                              </span>
                            )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DBE7E1] bg-white text-[#006A4E] transition ${
                        isExpanded ? "rotate-180 bg-[#006A4E] text-white" : ""
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>

                  {/* Expanded Details Panel */}
                  {isExpanded && (
                    <div className="space-y-3 border-t border-[#DBE7E1]/80 bg-[#F9FBFA] px-3.5 py-3.5 sm:px-5 sm:py-4">
                      {/* Identity & Actions Row */}
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          {u.username && (
                            <code className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono font-bold text-[#0D1B16]">
                              @{u.username}
                            </code>
                          )}
                          <span className="inline-flex min-w-0 items-center gap-1 break-all">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-[#006A4E]" />
                            <span>
                              {u.email ||
                                (isEn ? "Not set yet" : "যুক্ত করা হয়নি")}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                u.email_verified
                                  ? "bg-emerald-100 text-[#006A4E]"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {u.email_verified
                                ? isEn
                                  ? "Verified"
                                  : "ভেরিফাইড"
                                : isEn
                                  ? "Verify on Login"
                                  : "লগইনে ভেরিফাই"}
                            </span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              u.is_active
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-[#E63946] text-white"
                            }`}
                          >
                            {u.is_active ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" />
                                <span>{isEn ? "Active" : "সক্রিয়"}</span>
                              </>
                            ) : (
                              <>
                                <Ban className="h-3 w-3" />
                                <span>{isEn ? "Inactive" : "নিষ্ক্রিয়"}</span>
                              </>
                            )}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`${u.full_name} role`}
                            value={u.role}
                            disabled={
                              isPending ||
                              isSelf ||
                              targetIsSuper ||
                              lockedByHierarchy
                            }
                            onChange={(e) => {
                              const newRole = e.target.value as AdminRole;
                              startTransition(async () => {
                                const res = await updateAdminUserAction({
                                  id: u.id,
                                  role: newRole,
                                  is_active: u.is_active,
                                  permissions:
                                    getDefaultPermissionsForRole(newRole),
                                });
                                setFeedback({
                                  ok: res.success,
                                  msg: res.message,
                                });
                              });
                            }}
                            className="rounded-lg border border-[#DBE7E1] bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                          >
                            {ROLE_META_OPTIONS.filter(
                              (opt) =>
                                opt.value !== "super_admin" ||
                                opt.value === u.role
                            ).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {isEn ? opt.labelEn : opt.label}
                              </option>
                            ))}
                          </select>

                          {!isSelf && !lockedByHierarchy && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => {
                                const nextActive = !u.is_active;
                                startTransition(async () => {
                                  const res = await updateAdminUserAction({
                                    id: u.id,
                                    role: u.role,
                                    is_active: nextActive,
                                    permissions: resolvedPermissions,
                                  });
                                  setFeedback({
                                    ok: res.success,
                                    msg: res.message,
                                  });
                                });
                              }}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                                u.is_active
                                  ? "border-red-200 bg-red-50 text-[#C81E2B] hover:bg-[#E63946] hover:text-white"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-[#006A4E] hover:text-white"
                              }`}
                            >
                              {u.is_active ? (
                                <>
                                  <Ban className="h-3.5 w-3.5" />
                                  <span>Disable</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Enable</span>
                                </>
                              )}
                            </button>
                          )}

                          {!lockedByHierarchy && (
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#006A4E] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#004D38]"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              <span>{isEn ? "Edit" : "সম্পাদনা"}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Super Admin Credentials Strip */}
                      {isCurrentSuperAdmin && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DBE7E1] bg-white px-3 py-2 text-xs">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="inline-flex items-center gap-1 font-bold text-[#004D38]">
                              <Lock className="h-3.5 w-3.5 text-[#006A4E]" />
                              <span>ID:</span>
                              <code className="font-mono text-[#0D1B16]">
                                {u.username || "—"}
                              </code>
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <span className="font-bold text-slate-600">
                                {isEn ? "Password:" : "পাসওয়ার্ড:"}
                              </span>
                              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-[#0D1B16]">
                                {revealedPasswords[u.id]
                                  ? u.viewable_password ||
                                    (isEn ? "Not stored" : "সংরক্ষিত নয়")
                                  : u.viewable_password
                                    ? "••••••••"
                                    : "—"}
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
                                      ? isEn
                                        ? "Hide password"
                                        : "পাসওয়ার্ড লুকান"
                                      : isEn
                                        ? "Show password"
                                        : "পাসওয়ার্ড দেখুন"
                                  }
                                  className="inline-flex items-center rounded border border-[#006A4E]/25 bg-[#F4F8F6] p-1 text-[#006A4E] hover:bg-[#006A4E] hover:text-white"
                                >
                                  {revealedPasswords[u.id] ? (
                                    <EyeOff className="h-3 w-3" />
                                  ) : (
                                    <Eye className="h-3 w-3" />
                                  )}
                                </button>
                              )}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>
                              {isEn
                                ? "Change ID / Password"
                                : "ID/পাসওয়ার্ড পরিবর্তন"}
                            </span>
                          </button>
                        </div>
                      )}

                      {/* Tick / Untick Permissions Grid */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#004D38]">
                            <CheckSquare className="h-3.5 w-3.5 text-[#006A4E]" />
                            <span>{isEn ? "Permissions" : "অনুমতিসমূহ"}</span>
                          </span>
                          {targetIsSuper && (
                            <span className="rounded-full bg-[#E63946]/10 px-2 py-0.5 text-[10px] font-bold text-[#C81E2B]">
                              {isEn ? "Full Access" : "সকল ক্ষমতা"}
                            </span>
                          )}
                        </div>

                        <PermissionTickGrid
                          permissions={resolvedPermissions}
                          disabled={
                            isPending || targetIsSuper || lockedByHierarchy
                          }
                          isEn={isEn}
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
                              setFeedback({
                                ok: res.success,
                                msg: res.message,
                              });
                            });
                          }}
                        />
                      </div>
                    </div>
                  )}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2.5 backdrop-blur-xs sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <UserCog className="h-5 w-5 text-[#006A4E]" />
                <h3 className="text-lg font-bold text-[#0D1B16]">
                  {isEn
                    ? "Create New User & Assign Permissions"
                    : "নতুন ব্যবহারকারী তৈরি ও অনুমতি নির্ধারণ"}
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
                  {isEn ? "Role" : "ভূমিকা (Role)"}{" "}
                  <span className="text-[#E63946]">*</span>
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
                      {isEn ? opt.labelEn : opt.label}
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
                  {isEn
                    ? "Recovery Email (used for Password Reset)"
                    : "রিকভারি ইমেইল (পাসওয়ার্ড রিসেটের জন্য)"}
                </label>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, email: e.target.value })
                  }
                  placeholder="user-real-email@gmail.com"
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
                        email: editForm.email,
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

              <div>
                <label className="mb-1 block text-xs font-bold">
                  {isEn
                    ? "Recovery Email (Password Reset)"
                    : "রিকভারি ইমেইল (পাসওয়ার্ড রিসেটের জন্য)"}
                </label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm({ ...editForm, email: e.target.value })
                  }
                  placeholder="user-real-email@gmail.com"
                  className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                />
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
                    disabled={
                      editTarget.id === currentUserId ||
                      editTarget.role === "super_admin"
                    }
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
                        opt.value !== "super_admin" ||
                        opt.value === editTarget.role
                    ).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isEn ? opt.labelEn : opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {!isCurrentSuperAdmin && (
                  <div>
                    <label className="mb-1 block text-xs font-bold">
                      {isEn
                        ? "New Password (optional)"
                        : "নতুন পাসওয়ার্ড (পরিবর্তন করতে চাইলে দিন)"}
                    </label>
                    <input
                      type="password"
                      value={editForm.new_password}
                      onChange={(e) =>
                        setEditForm({ ...editForm, new_password: e.target.value })
                      }
                      placeholder={
                        isEn
                          ? "Leave blank to keep existing"
                          : "খালি রাখলে আগের পাসওয়ার্ড থাকবে"
                      }
                      className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
                    />
                  </div>
                )}
              </div>

              <ImageUploadField
                label={
                  isEn
                    ? "User Profile Photo (Round Avatar)"
                    : "ব্যবহারকারীর প্রোফাইল ছবি (গোল অবতার)"
                }
                folder="profiles"
                value={editForm.photo_url}
                onChange={(url) =>
                  setEditForm({ ...editForm, photo_url: url })
                }
              />

              <PermissionTickPanel
                title={
                  isEn
                    ? "Module Permissions (Check / Uncheck)"
                    : "কাজের অনুমতি (টিক ✓ বা আনটিক করুন)"
                }
                role={editForm.role}
                permissions={editForm.permissions}
                isEn={isEn}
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
                  <span>
                    {isEn
                      ? "Keep account active (unblocked)"
                      : "অ্যাকাউন্ট সক্রিয় (আনব্লক) রাখুন"}
                  </span>
                </label>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold"
                >
                  {isEn ? "Cancel" : "বাতিল"}
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2 text-sm font-bold text-white"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isEn ? "Update" : "আপডেট করুন"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
