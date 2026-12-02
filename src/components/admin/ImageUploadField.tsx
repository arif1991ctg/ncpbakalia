"use client";

import React, { useState } from "react";
import { Upload, Loader2, X, Image as ImageIcon, CheckCircle2 } from "lucide-react";
import { SmartImage } from "@/components/ui/SmartImage";

async function compressImageFile(
  file: File
): Promise<{ blob: Blob; filename: string }> {
  const compressibleTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!compressibleTypes.includes(file.type) || file.size <= 180 * 1024) {
    return { blob: file, filename: file.name };
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("ছবি লোড করা যায়নি"));
      el.src = imageUrl;
    });

    const maxWidth = 1600;
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const targetW = Math.round(img.width * scale);
    const targetH = Math.round(img.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { blob: file, filename: file.name };
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);

    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", 0.82)
    );

    if (compressed && compressed.size < file.size) {
      const base = file.name.replace(/\.[^.]+$/, "");
      return { blob: compressed, filename: `${base}.webp` };
    }

    return { blob: file, filename: file.name };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function ImageUploadField({
  label,
  folder,
  value,
  onChange,
  accept = "image/*",
  placeholder = "ছবির URL অথবা ফাইল আপলোড করুন",
}: {
  label: string;
  folder: "news" | "members" | "gallery" | "hero" | "notices";
  value: string;
  onChange: (url: string) => void;
  accept?: string;
  placeholder?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedInfo, setUploadedInfo] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploadedInfo(null);

    if (file.size > 10 * 1024 * 1024) {
      setError("ফাইলের সাইজ সর্বোচ্চ ১০ মেগাবাইট হতে পারবে।");
      return;
    }

    setUploading(true);
    try {
      const { blob, filename } = await compressImageFile(file);

      const signRes = await fetch("/api/cloudinary/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder }),
      });

      const signData = (await signRes.json()) as {
        signature?: string;
        timestamp?: number;
        folder?: string;
        cloudName?: string;
        apiKey?: string;
        error?: string;
      };

      if (!signRes.ok || !signData.signature || !signData.cloudName || !signData.apiKey) {
        setError(signData.error || "Cloudinary স্বাক্ষর তৈরি করা যায়নি।");
        return;
      }

      const formData = new FormData();
      formData.append("file", blob, filename);
      formData.append("api_key", signData.apiKey);
      formData.append("timestamp", String(signData.timestamp));
      formData.append("signature", signData.signature);
      if (signData.folder) {
        formData.append("folder", signData.folder);
      }

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${signData.cloudName}/auto/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      const uploadJson = (await uploadRes.json()) as {
        secure_url?: string;
        error?: { message?: string };
      };

      if (!uploadRes.ok || !uploadJson.secure_url) {
        setError(
          uploadJson.error?.message || "Cloudinary-তে ফাইল আপলোড ব্যর্থ হয়েছে।"
        );
        return;
      }

      onChange(uploadJson.secure_url);
      const kb = Math.max(1, Math.round(blob.size / 1024));
      setUploadedInfo(`Cloudinary-তে সফলভাবে আপলোড হয়েছে (${kb} KB)`);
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

      {error && <p className="text-xs font-medium text-[#E63946]">{error}</p>}
      {uploadedInfo && (
        <p className="inline-flex items-center gap-1 text-xs font-medium text-[#006A4E]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{uploadedInfo}</span>
        </p>
      )}

      {value && !isPdf && (
        <div className="relative mt-2 inline-block overflow-hidden rounded-xl border border-[#DBE7E1] bg-[#F4F8F6]">
          <div className="relative h-28 w-44">
            <SmartImage
              src={value}
              alt="Preview"
              fill
              sizes="176px"
              className="object-cover"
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
