"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { Save, Loader2, Shield, Sparkles, UserCog } from "lucide-react";
import type { AdminProfile, AdminRole, SiteSettings } from "@/types/database";
import { ROLE_META_OPTIONS } from "@/lib/auth/permissions";
import { useSiteLanguage } from "@/components/i18n/LanguageProvider";
import { resolveOfficialWebsiteHost } from "@/lib/seo/site";
import {
  initializeDefaultOrgDataAction,
  saveSiteSettingsAction,
  updateAdminUserAction,
} from "@/app/actions/admin";

export function SettingsManagerClient({
  settings,
  adminProfiles,
  canManageUsers,
  currentUserRole,
}: {
  settings: SiteSettings | null;
  adminProfiles: AdminProfile[];
  canManageUsers: boolean;
  currentUserRole: AdminRole;
}) {
  const [lang] = useSiteLanguage();
  const isEn = lang === "en";
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );

  const [form, setForm] = useState({
    organization_name_bn:
      settings?.organization_name_bn ?? "জাতীয় নাগরিক পার্টি (এনসিপি)",
    organization_name_en:
      settings?.organization_name_en ?? "National Citizen Party (NCP)",
    committee_name_bn: settings?.committee_name_bn ?? "বাকলিয়া থানা কমিটি",
    committee_name_en:
      settings?.committee_name_en ?? "Bakalia Thana Committee",
    location_bn: settings?.location_bn ?? "চট্টগ্রাম মহানগর, বাংলাদেশ",
    location_en:
      settings?.location_en ?? "Chattogram Metropolitan, Bangladesh",
    email: settings?.email ?? "ncpbakalia@gmail.com",
    website: resolveOfficialWebsiteHost(settings?.website),
    phone: settings?.phone ?? "",
    office_address_bn: settings?.office_address_bn ?? "",
    office_hours_bn: settings?.office_hours_bn ?? "",
    facebook_url: settings?.facebook_url ?? "",
    youtube_url: settings?.youtube_url ?? "",
    twitter_url: settings?.twitter_url ?? "",
    instagram_url: settings?.instagram_url ?? "",
    about_title_bn: settings?.about_title_bn ?? "",
    about_subtitle_bn: settings?.about_subtitle_bn ?? "",
    about_content_bn: settings?.about_content_bn ?? "",
    mission_bn: settings?.mission_bn ?? "",
    vision_bn: settings?.vision_bn ?? "",
    core_values_json: JSON.stringify(settings?.core_values ?? [], null, 2),
    committee_intro_title_bn: settings?.committee_intro_title_bn ?? "",
    committee_intro_content_bn: settings?.committee_intro_content_bn ?? "",
    committee_units_json: JSON.stringify(
      settings?.committee_units ?? [],
      null,
      2
    ),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveSiteSettingsAction(form);
      setFeedback({ ok: res.success, msg: res.message });
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
            {isEn
              ? "Website Settings, Contact & About"
              : "ওয়েবসাইট সেটিংস, যোগাযোগ ও পরিচিতি"}
          </h2>
          <p className="text-xs text-slate-600 sm:text-sm">
            {isEn
              ? "Update contact info, social links, About Us, and committee introduction here"
              : "সংগঠনের যোগাযোগের তথ্য, সামাজিক লিঙ্ক, আমাদের সম্পর্কে এবং কমিটি পরিচিতি এখান থেকে হালনাগাদ করুন"}
          </p>
        </div>

        {!settings && (
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await initializeDefaultOrgDataAction();
                setFeedback({ ok: res.success, msg: res.message });
              })
            }
            className="inline-flex items-center gap-2 rounded-xl border border-[#006A4E] bg-[#006A4E]/10 px-4 py-2 text-xs font-bold text-[#006A4E] transition hover:bg-[#006A4E] hover:text-white"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {isEn
                ? "Initialize Default Org Data"
                : "প্রাথমিক সাংগঠনিক তথ্য সেটআপ করুন"}
            </span>
          </button>
        )}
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

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Contact & Footer Info */}
        <div className="space-y-4 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6">
          <h3 className="border-b border-slate-100 pb-2 text-base font-bold text-[#004D38]">
            {isEn ? "1. Contact & Footer Info" : "১. যোগাযোগ ও ফুটার তথ্য"}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">
                {isEn ? "Email Address" : "ইমেইল ঠিকানা"}
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">
                {isEn ? "Website" : "ওয়েবসাইট"}
              </label>
              <input
                type="text"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">
                {isEn ? "Phone Number" : "ফোন নম্বর"}
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">
                {isEn ? "Office Hours" : "কার্যালয় সময়"}
              </label>
              <input
                type="text"
                value={form.office_hours_bn}
                onChange={(e) =>
                  setForm({ ...form, office_hours_bn: e.target.value })
                }
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">
              কার্যালয়ের ঠিকানা (বাংলায়)
            </label>
            <input
              type="text"
              value={form.office_address_bn}
              onChange={(e) =>
                setForm({ ...form, office_address_bn: e.target.value })
              }
              className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">Facebook URL</label>
              <input
                type="url"
                value={form.facebook_url}
                onChange={(e) =>
                  setForm({ ...form, facebook_url: e.target.value })
                }
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">YouTube URL</label>
              <input
                type="url"
                value={form.youtube_url}
                onChange={(e) =>
                  setForm({ ...form, youtube_url: e.target.value })
                }
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">X / Twitter URL</label>
              <input
                type="url"
                value={form.twitter_url}
                onChange={(e) =>
                  setForm({ ...form, twitter_url: e.target.value })
                }
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Instagram URL</label>
              <input
                type="url"
                value={form.instagram_url}
                onChange={(e) =>
                  setForm({ ...form, instagram_url: e.target.value })
                }
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        {/* About & Vision */}
        <div className="space-y-4 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6">
          <h3 className="border-b border-slate-100 pb-2 text-base font-bold text-[#004D38]">
            ২. আমাদের সম্পর্কে ও আদর্শ
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">শিরোনাম</label>
              <input
                type="text"
                value={form.about_title_bn}
                onChange={(e) =>
                  setForm({ ...form, about_title_bn: e.target.value })
                }
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">উপ-শিরোনাম</label>
              <input
                type="text"
                value={form.about_subtitle_bn}
                onChange={(e) =>
                  setForm({ ...form, about_subtitle_bn: e.target.value })
                }
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">বিস্তারিত বিবরণ</label>
            <textarea
              rows={4}
              value={form.about_content_bn}
              onChange={(e) =>
                setForm({ ...form, about_content_bn: e.target.value })
              }
              className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold">লক্ষ্য (Mission)</label>
              <textarea
                rows={3}
                value={form.mission_bn}
                onChange={(e) =>
                  setForm({ ...form, mission_bn: e.target.value })
                }
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">রূপকল্প (Vision)</label>
              <textarea
                rows={3}
                value={form.vision_bn}
                onChange={(e) =>
                  setForm({ ...form, vision_bn: e.target.value })
                }
                className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold">
              মূলনীতি তালিকা (JSON: [&#123;&ldquo;title&rdquo;:&ldquo;...&rdquo;,&ldquo;description&rdquo;:&ldquo;...&rdquo;&#125;])
            </label>
            <textarea
              rows={4}
              value={form.core_values_json}
              onChange={(e) =>
                setForm({ ...form, core_values_json: e.target.value })
              }
              className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 font-mono text-xs"
            />
          </div>
        </div>

        {/* Committee Intro */}
        <div className="space-y-4 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6">
          <h3 className="border-b border-slate-100 pb-2 text-base font-bold text-[#004D38]">
            ৩. কমিটি পরিচিতি ও ওয়ার্ড ইউনিট
          </h3>
          <div>
            <label className="mb-1 block text-xs font-bold">
              কমিটি পরিচিতি শিরোনাম
            </label>
            <input
              type="text"
              value={form.committee_intro_title_bn}
              onChange={(e) =>
                setForm({ ...form, committee_intro_title_bn: e.target.value })
              }
              className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">
              কমিটি কাঠামোর বিবরণ
            </label>
            <textarea
              rows={3}
              value={form.committee_intro_content_bn}
              onChange={(e) =>
                setForm({ ...form, committee_intro_content_bn: e.target.value })
              }
              className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">
              ওয়ার্ড ইউনিট তালিকা (JSON: [&#123;&ldquo;name&rdquo;:&ldquo;...&rdquo;,&ldquo;focus&rdquo;:&ldquo;...&rdquo;,&ldquo;status&rdquo;:&ldquo;...&rdquo;&#125;])
            </label>
            <textarea
              rows={4}
              value={form.committee_units_json}
              onChange={(e) =>
                setForm({ ...form, committee_units_json: e.target.value })
              }
              className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 font-mono text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#004D38] sm:w-auto"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>
            {isEn ? "Save All Settings" : "সকল সেটিংস সংরক্ষণ করুন"}
          </span>
        </button>
      </form>

      {/* Role-Based Access Management */}
      {canManageUsers && adminProfiles.length > 0 && (
        <div className="space-y-4 rounded-2xl border border-[#DBE7E1] bg-white p-4 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-[#E63946]" />
              <h3 className="text-base font-bold text-[#0D1B16]">
                {isEn
                  ? "Admin Users & Role Access (RBAC)"
                  : "এডমিন ব্যবহারকারী ও ভূমিকা নিয়ন্ত্রণ (RBAC)"}
              </h3>
            </div>
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#006A4E]/10 px-3 py-1.5 text-xs font-bold text-[#006A4E] hover:bg-[#006A4E] hover:text-white"
            >
              <UserCog className="h-3.5 w-3.5" />
              <span>
                {isEn
                  ? "Manage Users & Permissions"
                  : "নতুন ইউজার ও বিস্তারিত টিক/আনটিক ব্যবস্থাপনা"}
              </span>
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {adminProfiles.map((u) => {
              const targetLocked =
                u.role === "super_admin" && currentUserRole !== "super_admin";
              return (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3"
                >
                  <div>
                    <div className="text-sm font-bold text-[#0D1B16]">
                      {u.full_name}
                      {u.designation ? ` — ${u.designation}` : ""}
                    </div>
                    <div className="text-xs text-slate-500">
                      {u.username ? `${u.username} • ` : ""}
                      {u.email}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <select
                      defaultValue={u.role}
                      disabled={isPending || targetLocked}
                      onChange={(e) =>
                        startTransition(async () => {
                          const res = await updateAdminUserAction({
                            id: u.id,
                            role: e.target.value as AdminRole,
                            is_active: u.is_active,
                          });
                          setFeedback({ ok: res.success, msg: res.message });
                        })
                      }
                      className="rounded-lg border border-[#DBE7E1] bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                    >
                      {ROLE_META_OPTIONS.filter(
                        (opt) =>
                          opt.value !== "super_admin" ||
                          currentUserRole === "super_admin" ||
                          u.role === "super_admin"
                      ).map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {isEn ? opt.labelEn : opt.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={isPending || targetLocked}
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
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold disabled:opacity-50 ${
                        u.is_active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {u.is_active
                        ? isEn
                          ? "Active"
                          : "সক্রিয়"
                        : isEn
                          ? "Inactive"
                          : "নিষ্ক্রিয়"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
