import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { getAdminSession } from "@/lib/data/admin-auth";
import { getCloudinaryConfig } from "@/lib/cloudinary/config";

const ALLOWED_FOLDERS = new Set([
  "news",
  "members",
  "gallery",
  "hero",
  "notices",
]);

export async function POST(request: Request) {
  const auth = await getAdminSession();
  if (!auth.session) {
    return NextResponse.json(
      { error: "অনুমতি নেই। অনুগ্রহ করে পুনরায় লগইন করুন।" },
      { status: 401 }
    );
  }

  const cfg = getCloudinaryConfig();
  if (!cfg.isConfigured) {
    return NextResponse.json(
      { error: "Cloudinary কনফিগার করা হয়নি (.env.local যাচাই করুন)।" },
      { status: 503 }
    );
  }

  let body: { folder?: string } = {};
  try {
    body = (await request.json()) as { folder?: string };
  } catch {
    body = {};
  }

  const folderName =
    body.folder && ALLOWED_FOLDERS.has(body.folder) ? body.folder : "news";
  const folder = `ncp-bakalia/${folderName}`;
  const timestamp = Math.round(Date.now() / 1000);

  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    cfg.apiSecret
  );

  return NextResponse.json({
    signature,
    timestamp,
    folder,
    cloudName: cfg.cloudName,
    apiKey: cfg.apiKey,
  });
}
