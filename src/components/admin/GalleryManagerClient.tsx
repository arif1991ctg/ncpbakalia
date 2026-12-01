"use client";

import React, { useState, useTransition } from "react";
import { Plus, Trash2, Eye, EyeOff, Loader2 } from "lucide-react";
import type { GalleryImage } from "@/types/database";
import {
  createGalleryImageAction,
  deleteGalleryImageAction,
  toggleGalleryPublishAction,
} from "@/app/actions/admin";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { SmartImage } from "@/components/ui/SmartImage";
import { formatBengaliDate } from "@/lib/utils/bengali";

export function GalleryManagerClient({ images }: { images: GalleryImage[] }) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(
    null
  );
  const [form, setForm] = useState({
    title: "",
    caption: "",
    category: "সাংগঠনিক কার্যক্রম",
    image_url: "",
    event_date: new Date().toISOString().slice(0, 10),
  });

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createGalleryImageAction(form);
      setFeedback({ ok: res.success, msg: res.message });
      if (res.success) {
        setForm({
          title: "",
          caption: "",
          category: "সাংগঠনিক কার্যক্রম",
          image_url: "",
          event_date: new Date().toISOString().slice(0, 10),
        });
      }
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-[#0D1B16] sm:text-2xl">
          ফটো গ্যালারি ব্যবস্থাপনা
        </h2>
        <p className="text-xs text-slate-600 sm:text-sm">
          সভা, সমাবেশ ও সাংগঠনিক কার্যক্রমের ছবি Supabase Storage-এ আপলোড করুন
        </p>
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

      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="space-y-4 rounded-2xl border border-[#DBE7E1] bg-white p-6 shadow-xs"
      >
        <h3 className="text-base font-bold text-[#0D1B16]">
          নতুন ছবি গ্যালারিতে যুক্ত করুন
        </h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold">
              ছবির শিরোনাম <span className="text-[#E63946]">*</span>
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="যেমন: বাকলিয়া কর্মী সম্মেলন ২০২৬"
              className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">বিভাগ</label>
            <input
              type="text"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">তারিখ</label>
            <input
              type="date"
              value={form.event_date}
              onChange={(e) => setForm({ ...form, event_date: e.target.value })}
              className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <ImageUploadField
          label="ছবি আপলোড করুন *"
          folder="gallery"
          value={form.image_url}
          onChange={(url) => setForm({ ...form, image_url: url })}
        />

        <div>
          <label className="mb-1 block text-xs font-bold">ক্যাপশন (ঐচ্ছিক)</label>
          <input
            type="text"
            value={form.caption}
            onChange={(e) => setForm({ ...form, caption: e.target.value })}
            className="w-full rounded-xl border border-[#DBE7E1] px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-[#006A4E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#004D38]"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          <span>গ্যালারিতে যুক্ত করুন</span>
        </button>
      </form>

      {/* Gallery Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((img) => (
          <div
            key={img.id}
            className="overflow-hidden rounded-2xl border border-[#DBE7E1] bg-white shadow-xs"
          >
            <div className="relative aspect-[16/10] w-full bg-slate-100">
              <SmartImage
                src={img.image_url}
                alt={img.title}
                fill
                sizes="(max-width: 768px) 100vw, 33vw"
                className="object-cover"
              />
            </div>
            <div className="space-y-2 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="rounded-full bg-[#006A4E]/10 px-2 py-0.5 font-semibold text-[#006A4E]">
                  {img.category}
                </span>
                {img.event_date && (
                  <span className="text-slate-500">
                    {formatBengaliDate(img.event_date)}
                  </span>
                )}
              </div>
              <h4 className="font-bold text-[#0D1B16]">{img.title}</h4>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await toggleGalleryPublishAction(
                        img.id,
                        !img.is_published
                      );
                      setFeedback({ ok: res.success, msg: res.message });
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#004D38]"
                >
                  {img.is_published ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>প্রকাশিত</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>লুকানো</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    if (!window.confirm("ছবিটি মুছে ফেলতে চান?")) return;
                    startTransition(async () => {
                      const res = await deleteGalleryImageAction(img.id);
                      setFeedback({ ok: res.success, msg: res.message });
                    });
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#E63946]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>মুছুন</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
