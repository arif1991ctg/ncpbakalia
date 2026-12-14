"use client";

import React, { useState } from "react";
import { Upload, Loader2, X, Image as ImageIcon, CheckCircle2 } from "lucide-react";
import { SmartImage } from "@/components/ui/SmartImage";
import {
  uploadFileToCloudinary,
  type UploadFolder,
} from "@/lib/cloudinary/client-upload";

export function ImageUploadField({
  label,
  folder,
  value,
  onChange,
  accept = "image/*",
  placeholder = "ছবির URL অথবা ফাইল আপলোড করুন",
}: {
  label: string;
  folder: UploadFolder;
  value: string;
  onChange: (url: string) => void;
  accept?: string;
  placeholder?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [normalizePortrait, setNormalizePortrait] = useState(
    folder === "members" || folder === "profiles"
  );
  const [error, setError] = useState<string | null>(null);
  const [uploadedInfo, setUploadedInfo] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploadedInfo(null);
    setUploading(true);
    try {
      const { secureUrl, sizeKb } = await uploadFileToCloudinary(file, {
        folder,
        normalizePortrait:
          (folder === "members" || folder === "profiles") && normalizePortrait,
      });
      onChange(secureUrl);
      setUploadedInfo(`Cloudinary-তে সফলভাবে আপলোড হয়েছে (${sizeKb} KB)`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ফাইল আপলোডে অপ্রত্যাশিত ত্রুটি হয়েছে।"
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const isPdf = value.toLowerCase().endsWith(".pdf");
  const isMemberPhoto = folder === "members" || folder === "profiles";

  return (
    <div className="space-y-2">
      <label className="block text-xs font-bold text-[#0D1B16] sm:text-sm">
        {label}
      </label>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 rounded-xl border border-[#DBE7E1] bg-white px-3.5 py-2 text-sm focus:border-[#006A4E] focus:outline-hidden"
        />

        <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#006A4E] bg-[#006A4E]/10 px-4 py-2 text-xs font-bold text-[#006A4E] transition hover:bg-[#006A4E] hover:text-white sm:text-sm">
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>অপ্টিমাইজ ও আপলোড হচ্ছে...</span>
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              <span>ফাইল আপলোড</span>
            </>
          )}
          <input
            type="file"
            accept={accept}
            onChange={handleFileChange}
            disabled={uploading}
            className="sr-only"
          />
        </label>
      </div>

      {isMemberPhoto && (
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={normalizePortrait}
            onChange={(e) => setNormalizePortrait(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-[#006A4E]"
          />
          <span>
            স্বয়ংক্রিয়ভাবে অভিন্ন পোর্ট্রেট মাপে (800×840) ক্রপ ও অপ্টিমাইজ করুন
          </span>
        </label>
      )}

      {error && <p className="text-xs font-medium text-[#E63946]">{error}</p>}
      {uploadedInfo && (
        <p className="inline-flex items-center gap-1 text-xs font-medium text-[#006A4E]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{uploadedInfo}</span>
        </p>
      )}

      {value && !isPdf && (
        <div className="relative mt-2 inline-block overflow-hidden rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]">
          <div
            className={`relative ${isMemberPhoto ? "h-36 w-[137px]" : "h-28 w-44"}`}
          >
            <SmartImage
              src={value}
              alt="Preview"
              fill
              sizes={isMemberPhoto ? "140px" : "176px"}
              className={`object-cover ${isMemberPhoto ? "object-top" : ""}`}
            />
          </div>
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="ছবি সরান"
            className="absolute right-1.5 top-1.5 rounded-full bg-black/70 p-1 text-white hover:bg-[#E63946]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {!value && (
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <ImageIcon className="h-3.5 w-3.5" />
          <span>
            ছবি স্বয়ংক্রিয়ভাবে WebP ফরম্যাটে কম্প্রেস হয়ে Cloudinary-তে সংরক্ষিত হবে
          </span>
        </div>
      )}
    </div>
  );
}
