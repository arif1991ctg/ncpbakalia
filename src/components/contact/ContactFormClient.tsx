"use client";

import React, { useActionState } from "react";
import { CheckCircle2, AlertCircle, Send, Loader2 } from "lucide-react";
import {
  submitContactMessage,
  type ContactFormState,
} from "@/app/actions/public";

const INITIAL_STATE: ContactFormState = {
  success: false,
  message: "",
};

export function ContactFormClient() {
  const [state, formAction, pending] = useActionState(
    submitContactMessage,
    INITIAL_STATE
  );

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-2xl border border-[#DBE7E1] bg-white p-6 shadow-xs sm:p-8"
    >
      <div>
        <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
          সরাসরি বার্তা পাঠান
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          বাকলিয়া থানা এলাকার যেকোনো নাগরিক সমস্যা, পরামর্শ বা সাংগঠনিক যোগাযোগের
          জন্য নিচের ফর্মটি পূরণ করুন।
        </p>
      </div>

      {state.message && (
        <div
          aria-live="polite"
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm ${
            state.success
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-[#E63946]/30 bg-red-50 text-red-900"
          }`}
        >
          {state.success ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#006A4E]" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#E63946]" />
          )}
          <span>{state.message}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-name"
            className="mb-1.5 block text-sm font-semibold text-[#0D1B16]"
          >
            আপনার নাম <span className="text-[#E63946]">*</span>
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            placeholder="পূর্ণ নাম লিখুন"
            className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]/50 px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
          />
        </div>

        <div>
          <label
            htmlFor="contact-phone"
            className="mb-1.5 block text-sm font-semibold text-[#0D1B16]"
          >
            মোবাইল নম্বর
          </label>
          <input
            id="contact-phone"
            name="phone"
            type="tel"
            placeholder="01XXXXXXXXX"
            className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]/50 px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-email"
            className="mb-1.5 block text-sm font-semibold text-[#0D1B16]"
          >
            ইমেইল ঠিকানা
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            placeholder="example@email.com"
            className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]/50 px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
          />
        </div>

        <div>
          <label
            htmlFor="contact-subject"
            className="mb-1.5 block text-sm font-semibold text-[#0D1B16]"
          >
            বিষয় <span className="text-[#E63946]">*</span>
          </label>
          <input
            id="contact-subject"
            name="subject"
            type="text"
            required
            placeholder="বার্তার বিষয় লিখুন"
            className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]/50 px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="mb-1.5 block text-sm font-semibold text-[#0D1B16]"
        >
          বিস্তারিত বার্তা <span className="text-[#E63946]">*</span>
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={5}
          required
          placeholder="আপনার বক্তব্য, পরামর্শ বা অভিযোগ বিস্তারিত লিখুন..."
          className="w-full rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]/50 px-3.5 py-2.5 text-sm focus:border-[#006A4E] focus:bg-white focus:outline-hidden"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#006A4E] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#004D38] disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto"
      >
        {pending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>পাঠানো হচ্ছে...</span>
          </>
        ) : (
          <>
            <Send className="h-4 w-4" />
            <span>বার্তা পাঠান</span>
          </>
        )}
      </button>
    </form>
  );
}
