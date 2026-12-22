import React, { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/data/admin-auth";
import { getAdminMembershipApplicationById } from "@/lib/data/membership-queries";
import {
  getInterestLabelBn,
  getProfessionLabelBn,
  getWardLabelBn,
  MEMBERSHIP_STATUS_META,
} from "@/lib/membership/validation";
import { formatBengaliDate, toBengaliDigits } from "@/lib/utils/bengali";
import { PrintApplicationToolbar } from "@/components/admin/PrintApplicationToolbar";

async function PrintableDossierContent({
  paramsPromise,
  searchParamsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
  searchParamsPromise: Promise<{ autoprint?: string }>;
}) {
  await connection();
  await requirePermission("membership");
  const [{ id }, sp] = await Promise.all([paramsPromise, searchParamsPromise]);
  const autoPrint = sp?.autoprint === "1";

  const app = await getAdminMembershipApplicationById(id);
  if (!app) notFound();

  const statusMeta =
    MEMBERSHIP_STATUS_META[app.status] ?? MEMBERSHIP_STATUS_META.pending;

  const whatsappDisplay = app.whatsapp_number
    ? app.is_mobile_whatsapp
      ? `${app.whatsapp_number} (মোবাইল ও হোয়াটসঅ্যাপ একই)`
      : app.whatsapp_number
    : "নেই";

  return (
    <div className="min-h-screen bg-slate-100 pb-10 print:min-h-0 print:bg-white print:pb-0">
      <PrintApplicationToolbar application={app} autoPrint={autoPrint} />

      {/* Crisp A4 Formal Application File */}
      <article className="mx-auto my-6 max-w-[210mm] border border-slate-300 bg-white p-6 shadow-md sm:p-10 print:my-0 print:max-w-none print:border-0 print:p-2 print:shadow-none">
        {/* Official Header */}
        <header className="flex flex-col items-start justify-between gap-4 border-b-2 border-[#006A4E] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/ncp-logo.png"
              alt="জাতীয় নাগরিক পার্টি (এনসিপি) লোগো"
              className="h-14 w-14 shrink-0 object-contain sm:h-16 sm:w-16"
            />
            <div>
              <h1 className="text-lg font-extrabold text-[#004D38] sm:text-xl">
                জাতীয় নাগরিক পার্টি (এনসিপি)
              </h1>
              <p className="text-xs font-bold text-[#E63946] sm:text-sm">
                বাকলিয়া থানা কমিটি • চট্টগ্রাম মহানগর, বাংলাদেশ
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                সদস্যপদ আবেদনপত্র ও যাচাই নথি (Membership Application File)
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-right print:bg-white">
            <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              আবেদন আইডি (Application ID)
            </div>
            <div className="font-mono text-sm font-black text-[#004D38]">
              {app.application_id}
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-slate-600">
              জমা: {formatBengaliDate(app.created_at, { includeTime: true })}
            </div>
          </div>
        </header>

        {/* Top Photo + Primary Summary */}
        <section className="mt-5 flex flex-col-reverse gap-5 sm:flex-row sm:items-start">
          <div className="flex-1 overflow-hidden rounded-lg border border-slate-300">
            <table className="w-full border-collapse text-xs sm:text-[13px]">
              <tbody>
                <tr className="border-b border-slate-200">
                  <th className="w-36 bg-slate-50 px-3 py-2 text-left font-bold text-slate-700 print:bg-slate-50">
                    আবেদনকারীর নাম
                  </th>
                  <td className="px-3 py-2 font-extrabold text-[#0D1B16]">
                    <div>{app.full_name}</div>
                    {app.full_name_en && (
                      <div className="mt-0.5 text-xs font-bold tracking-wide text-slate-600 uppercase">
                        {app.full_name_en}
                      </div>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    পিতার নাম
                  </th>
                  <td className="px-3 py-2 text-slate-800">
                    {app.father_name || "—"}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    মাতার নাম
                  </th>
                  <td className="px-3 py-2 text-slate-800">
                    {app.mother_name || "—"}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    জন্মতারিখ ও বয়স
                  </th>
                  <td className="px-3 py-2 text-slate-800">
                    {app.date_of_birth} ({toBengaliDigits(app.age_at_submission)} বছর)
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    পরিচয়পত্র / ভোটার নং
                  </th>
                  <td className="px-3 py-2 font-mono text-slate-800">
                    <div>
                      {app.has_identity_number
                        ? `${app.identity_type.toUpperCase()}: ${app.identity_masked || "সংরক্ষিত"}`
                        : "প্রদান করা হয়নি"}
                    </div>
                    {app.ec_voter_no && (
                      <div className="mt-0.5 font-sans text-[11px] font-bold text-[#006A4E]">
                        ইসি ভোটার যাচাইকৃত ✓ (নং: <span className="font-mono">{app.ec_voter_no}</span>)
                      </div>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Framed Applicant Portrait Photo */}
          <div className="mx-auto flex shrink-0 flex-col items-center sm:mx-0">
            <div className="h-36 w-32 overflow-hidden rounded-lg border-2 border-[#006A4E]/50 bg-slate-50 p-1">
              {app.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={app.photo_url}
                  alt={app.full_name}
                  className="h-full w-full rounded object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-center text-[11px] font-semibold text-slate-400">
                  ছবি নেই
                </div>
              )}
            </div>
            <span className="mt-1 text-[10px] font-bold text-slate-500">
              আবেদনকারীর ছবি
            </span>
          </div>
        </section>

        {/* Contact & Ward Structured Section */}
        <section className="mt-5">
          <h2 className="mb-2 border-l-4 border-[#006A4E] pl-2.5 text-xs font-extrabold tracking-wide text-[#004D38] uppercase sm:text-sm">
            যোগাযোগ ও ওয়ার্ড তথ্য
          </h2>
          <div className="overflow-hidden rounded-lg border border-slate-300">
            <table className="w-full border-collapse text-xs sm:text-[13px]">
              <tbody>
                <tr className="border-b border-slate-200">
                  <th className="w-40 bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    মোবাইল নম্বর
                  </th>
                  <td className="px-3 py-2 font-mono font-bold text-[#0D1B16]">
                    {app.mobile}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    হোয়াটসঅ্যাপ নম্বর
                  </th>
                  <td className="px-3 py-2 font-semibold text-[#004D38]">
                    {whatsappDisplay}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    ইমেইল ঠিকানা
                  </th>
                  <td className="px-3 py-2 text-slate-800">
                    {app.email || "—"}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    ওয়ার্ড ও এলাকা
                  </th>
                  <td className="px-3 py-2 font-bold text-[#004D38]">
                    {getWardLabelBn(app.ward)} • {app.area_name}
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    বর্তমান ঠিকানা
                  </th>
                  <td className="px-3 py-2 text-slate-800">
                    {app.present_address}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Profession & Organizational Status */}
        <section className="mt-5">
          <h2 className="mb-2 border-l-4 border-[#006A4E] pl-2.5 text-xs font-extrabold tracking-wide text-[#004D38] uppercase sm:text-sm">
            পেশা ও সাংগঠনিক তথ্য
          </h2>
          <div className="overflow-hidden rounded-lg border border-slate-300">
            <table className="w-full border-collapse text-xs sm:text-[13px]">
              <tbody>
                <tr className="border-b border-slate-200">
                  <th className="w-40 bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    পেশা
                  </th>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {getProfessionLabelBn(app.profession)}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    সাংগঠনিক আগ্রহ
                  </th>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {getInterestLabelBn(app.interested_in)}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    বর্তমান অবস্থা (Status)
                  </th>
                  <td className="px-3 py-2 font-extrabold text-[#004D38]">
                    {statusMeta.labelBn}
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left font-bold text-slate-700">
                    প্রশাসনিক নোট
                  </th>
                  <td className="px-3 py-2 text-slate-700">
                    {app.admin_notes || "কোনো মন্তব্য যুক্ত হয়নি"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Declaration & Official Signature Block */}
        <section className="mt-5 rounded-lg border border-slate-300 bg-slate-50/70 p-3.5 text-[11px] leading-relaxed text-slate-700 print:bg-white">
          <span className="font-bold text-[#004D38]">অঙ্গীকার ও সম্মতি:</span>{" "}
          আবেদনকারী অনলাইনে (
          {formatBengaliDate(app.consent_at, { includeTime: true })}) ঘোষণা
          করেছেন যে প্রদত্ত সকল তথ্য সঠিক ও সত্য এবং সাংগঠনিক যাচাই-বাছাইয়ের জন্য
          ব্যবহারে সম্মত।
        </section>

        <footer className="mt-12 grid grid-cols-3 gap-6 pt-4 text-center text-xs font-bold text-slate-700">
          <div className="border-t border-slate-400 pt-2">
            তথ্য যাচাইকারী
          </div>
          <div className="border-t border-slate-400 pt-2">
            দপ্তর সম্পাদক
          </div>
          <div className="border-t border-slate-400 pt-2">
            আহ্বায়ক / সদস্য সচিব
          </div>
        </footer>
      </article>
    </div>
  );
}

export default function AdminMembershipPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ autoprint?: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">ফাইল প্রস্তুত হচ্ছে...</div>}>
      <PrintableDossierContent
        paramsPromise={params}
        searchParamsPromise={searchParams}
      />
    </Suspense>
  );
}
