import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { getFirebaseAdminConfig } from "@/lib/firebase/config";
import { getCloudinaryConfig } from "@/lib/cloudinary/config";
import {
  consumeRateLimit,
  getClientIpFromRequest,
} from "@/lib/membership/security";

const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

function hasValidImageSignature(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return true;
  }
  // WEBP: "RIFF"...."WEBP"
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return true;
  }
  return false;
}

export async function POST(req: NextRequest) {
  const cld = getCloudinaryConfig();
  if (!cld.isConfigured) {
    return NextResponse.json(
      { success: false, message: "ছবি আপলোড সার্ভার কনফিগার করা হয়নি।" },
      { status: 503 }
    );
  }

  if (getFirebaseAdminConfig().isConfigured) {
    const db = getAdminFirestore();
    if (db) {
      const clientIp = getClientIpFromRequest(req);
      const rl = await consumeRateLimit(
        db,
        "photo_upload",
        clientIp,
        15,
        15 * 60 * 1000
      );
      if (!rl.allowed) {
        return NextResponse.json(
          {
            success: false,
            message: "অতিরিক্ত আপলোড চেষ্টার কারণে কিছুক্ষণ পর আবার চেষ্টা করুন।",
          },
          { status: 429 }
        );
      }
    }
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { success: false, message: "ছবির ফাইল পড়া যায়নি।" },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { success: false, message: "অনুগ্রহ করে একটি ছবি নির্বাচন করুন।" },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      {
        success: false,
        message: "শুধুমাত্র JPG, PNG অথবা WebP ছবি আপলোড করা যাবে।",
      },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      {
        success: false,
        message: "ছবির সাইজ সর্বোচ্চ ৩ মেগাবাইটের মধ্যে হতে হবে।",
      },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!hasValidImageSignature(buffer)) {
    return NextResponse.json(
      { success: false, message: "সঠিক ছবি ফাইল নির্বাচন করুন।" },
      { status: 400 }
    );
  }

  cloudinary.config({
    cloud_name: cld.cloudName,
    api_key: cld.apiKey,
    api_secret: cld.apiSecret,
    secure: true,
  });

  try {
    const uploadedUrl = await new Promise<string>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "ncp-bakalia/membership-applicants",
          resource_type: "image",
          transformation: [
            {
              width: 800,
              height: 840,
              crop: "fill",
              gravity: "face",
              quality: "auto",
              fetch_format: "webp",
            },
          ],
        },
        (error, result) => {
          if (error || !result?.secure_url) {
            reject(error || new Error("Cloudinary upload failed"));
          } else {
            resolve(result.secure_url);
          }
        }
      );
      stream.end(buffer);
    });

    return NextResponse.json({
      success: true,
      url: uploadedUrl,
      sizeKb: Math.max(1, Math.round(buffer.length / 1024)),
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "ছবি আপলোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।",
      },
      { status: 500 }
    );
  }
}
