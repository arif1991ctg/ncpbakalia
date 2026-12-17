import { NextResponse } from "next/server";
import {
  canAccessNews,
  canAccessNoticesPrograms,
  canApproveContent,
  getAdminSession,
} from "@/lib/data/admin-auth";
import {
  AiGatewayError,
  runAiContentAssist,
  type AiAssistMode,
  type AiContentType,
} from "@/lib/ai/gateway";

export async function POST(request: Request) {
  const { session, isConfigured } = await getAdminSession();
  if (!isConfigured || !session) {
    return NextResponse.json(
      { success: false, message: "অনুমোদনহীন অনুরোধ। অনুগ্রহ করে আবার লগইন করুন।" },
      { status: 401 }
    );
  }

  const profile = session.profile;
  if (
    !canAccessNews(profile) &&
    !canAccessNoticesPrograms(profile) &&
    !canApproveContent(profile)
  ) {
    return NextResponse.json(
      { success: false, message: "AI রাইটিং অ্যাসিস্ট্যান্ট ব্যবহারের অনুমতি নেই।" },
      { status: 403 }
    );
  }

  let body: {
    contentType?: string;
    mode?: string;
    notes?: string;
    title?: string;
    summary?: string;
    body?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { success: false, message: "অবৈধ অনুরোধ ফরম্যাট।" },
      { status: 400 }
    );
  }

  const contentType: AiContentType =
    body.contentType === "news" ||
    body.contentType === "notice" ||
    body.contentType === "program"
      ? body.contentType
      : "notice";

  if (contentType === "news" && !canAccessNews(profile) && !canApproveContent(profile)) {
    return NextResponse.json(
      { success: false, message: "সংবাদ তৈরির অনুমতি নেই।" },
      { status: 403 }
    );
  }
  if (
    (contentType === "notice" || contentType === "program") &&
    !canAccessNoticesPrograms(profile) &&
    !canApproveContent(profile)
  ) {
    return NextResponse.json(
      { success: false, message: "নোটিশ/কর্মসূচি তৈরির অনুমতি নেই।" },
      { status: 403 }
    );
  }

  const mode: AiAssistMode =
    body.mode === "translate_en" ||
    body.mode === "translate_bn" ||
    body.mode === "draft"
      ? body.mode
      : "draft";

  if (mode === "draft") {
    const notes = (body.notes ?? "").trim();
    if (notes.length < 5) {
      return NextResponse.json(
        { success: false, message: "খসড়া তৈরি করতে কমপক্ষে ৫ অক্ষরের মূল পয়েন্ট লিখুন।" },
        { status: 400 }
      );
    }
    if (notes.length > 2500) {
      return NextResponse.json(
        { success: false, message: "মূল পয়েন্ট অনেক বড় (সর্বোচ্চ ২৫০০ অক্ষর)।" },
        { status: 400 }
      );
    }
  } else {
    const combined = `${body.title ?? ""}${body.summary ?? ""}${body.body ?? ""}`.trim();
    if (!combined) {
      return NextResponse.json(
        { success: false, message: "অনুবাদ করার জন্য আগে শিরোনাম বা বিবরণ লিখুন।" },
        { status: 400 }
      );
    }
  }

  try {
    const result = await runAiContentAssist({
      contentType,
      mode,
      notes: (body.notes ?? "").slice(0, 2500),
      title: (body.title ?? "").slice(0, 300),
      summary: (body.summary ?? "").slice(0, 800),
      body: (body.body ?? "").slice(0, 8000),
    });

    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    if (err instanceof AiGatewayError) {
      return NextResponse.json(
        { success: false, message: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { success: false, message: "AI অনুরোধ সম্পন্ন করা যায়নি।" },
      { status: 500 }
    );
  }
}
