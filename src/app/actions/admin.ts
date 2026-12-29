"use server";

import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { DEFAULT_SITE_HOST, resolveOfficialWebsiteHost } from "@/lib/seo/site";
import {
  ADMIN_PRESENCE_COOKIE,
  ADMIN_SESSION_COOKIE,
  getFirebaseClientConfig,
} from "@/lib/firebase/config";
import {
  SESSION_ABSOLUTE_TTL_MS,
  createSignedSessionToken,
  encryptAdminPassword,
  encryptSensitiveText,
  hashPassword,
  verifyPassword,
} from "@/lib/auth/session";
import {
  EMAIL_CONFIG_COLLECTION,
  EMAIL_CONFIG_DOC_ID,
  EMAIL_VAULT_DOMAIN,
  sendContactReplyEmail,
  sendSecurityEmail,
  type EmailProviderKind,
} from "@/lib/auth/mailer";
import { logAuthSecurityEvent, maskIp } from "@/lib/auth/rate-limit";
import {
  canAccessGallery,
  canAccessMessages,
  canAccessNews,
  canAccessNoticesPrograms,
  canAccessTicker,
  canApproveContent,
  canManageHero,
  canManageMembers,
  canManageSiteConfig,
  canManageUsers,
  getAdminSession,
  getRoleLabelBn,
  isSuperAdmin,
  requireAdmin,
  type AdminSession,
} from "@/lib/data/admin-auth";
import {
  resolvePendingRequestsForTarget,
  submitAuthorizationRequest,
} from "@/lib/data/authorization-requests";
import {
  resolveUserPermissions,
  type AdminPermissions,
} from "@/lib/auth/permissions";
import { createSlug, sanitizeCustomSlug } from "@/lib/utils/bengali";
import { normalizeTickerLink } from "@/lib/utils/ticker";
import { generateBilingualSeoMeta } from "@/lib/seo/bilingual-ai";
import {
  renderArticleContentToHtml,
  stripHtmlToPlainText,
} from "@/lib/news/rich-content";
import {
  NEWS_CATEGORIES,
  type AdminRole,
  AuthorizationActionType,
  ContactMessageStatus,
  HeroPopupConfig,
  NewsCategory,
  NoticePriority,
  ProgramStatus,
  ReviewableCollection,
} from "@/types/database";

async function queueSuperAdminRequest(
  db: FirebaseFirestore.Firestore,
  session: AdminSession,
  params: {
    actionType: AuthorizationActionType;
    moduleLabel: string;
    actionLabel: string;
    targetCollection: string;
    targetId: string | null;
    targetTitle: string;
    payload?: Record<string, unknown> | null;
  }
): Promise<ActionResult> {
  const queued = await submitAuthorizationRequest(db, session, params);
  updateTag("admin-badges");
  revalidatePath("/admin", "layout");
  revalidatePath("/admin");
  return {
    success: true,
    message: queued.duplicate
      ? "এই কাজের অনুমোদন অনুরোধ ইতিমধ্যেই সুপার এডমিনের কাছে অপেক্ষমাণ রয়েছে।"
      : `${params.actionLabel}-এর জন্য সুপার এডমিনের অনুমোদন (Authorization) অনুরোধ পাঠানো হয়েছে। অনুমোদনের পর এটি কার্যকর হবে।`,
  };
}

export interface ActionResult {
  success: boolean;
  message: string;
}

export interface TickerToggleActionResult extends ActionResult {
  inTicker?: boolean;
}

export async function signOutAdminAction(): Promise<void> {
  const auth = await getAdminSession();
  const db = getAdminFirestore();
  if (auth.session && db) {
    const nextSv = Number(auth.session.profile.session_version ?? 1) + 1;
    await db
      .collection("admin_profiles")
      .doc(auth.session.userId)
      .update({
        session_version: nextSv,
        last_active_at: 0,
        updated_at: new Date().toISOString(),
      })
      .catch(() => {});
  }
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  cookieStore.delete(ADMIN_PRESENCE_COOKIE);
  redirect("/admin/login?reason=logged_out");
}

const ALL_PUBLIC_TAGS = [
  "public-site",
  "public-hero",
  "public-ticker",
  "public-news",
  "public-members",
  "public-notices",
  "public-programs",
  "public-gallery",
  "public-stats",
] as const;

function invalidatePublicTags(...tags: string[]) {
  const targets = tags.length > 0 ? tags : [...ALL_PUBLIC_TAGS];
  for (const tag of targets) {
    updateTag(tag);
  }
  updateTag("admin-badges");
  updateTag("admin-summary");
}

function revalidatePublicSite() {
  invalidatePublicTags();
  revalidatePath("/");
  revalidatePath("/about");
  revalidatePath("/committee");
  revalidatePath("/leaders");
  revalidatePath("/news");
  revalidatePath("/programs");
  revalidatePath("/notices");
  revalidatePath("/gallery");
  revalidatePath("/contact");
  revalidatePath("/sitemap.xml");
  revalidatePath("/feed.xml");
  revalidatePath("/robots.txt");
}

function errMsg(err: unknown, fallback = "ত্রুটি"): string {
  return err instanceof Error ? err.message : fallback;
}

function buildPublishAndApprovalMeta(
  session: AdminSession,
  requestedPublish: boolean,
  now: string
) {
  const canPublish = canApproveContent(session.profile);
  const submitterDesignation =
    session.profile.designation || getRoleLabelBn(session.profile.role);

  if (canPublish) {
    return {
      isPublished: requestedPublish,
      fields: {
        approval_status: "approved" as const,
        submitted_by_id: session.userId,
        submitted_by_name: session.profile.full_name,
        submitted_by_designation: submitterDesignation,
        reviewed_by_name: session.profile.full_name,
        reviewed_at: now,
      },
      pendingNotice: "",
    };
  }

  return {
    isPublished: false,
    fields: {
      approval_status: "pending" as const,
      submitted_by_id: session.userId,
      submitted_by_name: session.profile.full_name,
      submitted_by_designation: submitterDesignation,
      reviewed_by_name: null,
      reviewed_at: null,
    },
    pendingNotice:
      "তথ্যটি সংরক্ষিত হয়েছে এবং এডমিনের চূড়ান্ত অনুমোদনের (Confirm) জন্য পাঠানো হয়েছে।",
  };
}

/* ============================================================================
 * 0. PENDING CONTENT APPROVALS (Admin / Super Admin only)
 * ========================================================================== */
const ALLOWED_REVIEW_COLLECTIONS = new Set<ReviewableCollection>([
  "news_articles",
  "notices",
  "programs",
  "ticker_messages",
  "gallery_images",
]);

export async function reviewPendingContentAction(
  collection: ReviewableCollection,
  id: string,
  decision: "approve" | "reject"
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canApproveContent(session.profile)) {
    return {
      success: false,
      message: "শুধুমাত্র অনুমোদনপ্রাপ্ত এডমিন কন্টেন্ট অনুমোদন করতে পারবেন।",
    };
  }
  if (!ALLOWED_REVIEW_COLLECTIONS.has(collection)) {
    return { success: false, message: "অবৈধ কন্টেন্ট ধরন।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const now = new Date().toISOString();
  const isApproved = decision === "approve";

  const updatePayload: Record<string, unknown> = {
    approval_status: isApproved ? "approved" : "rejected",
    reviewed_by_name: session.profile.full_name,
    reviewed_at: now,
    updated_at: now,
  };

  if (collection === "ticker_messages") {
    updatePayload.is_active = isApproved;
  } else {
    updatePayload.is_published = isApproved;
    if (
      isApproved &&
      (collection === "news_articles" || collection === "notices")
    ) {
      updatePayload.published_at = now;
    }
  }

  try {
    await db.collection(collection).doc(id).update(updatePayload);
    revalidatePublicSite();
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    revalidatePath("/admin/news");
    revalidatePath("/admin/notices");
    revalidatePath("/admin/ticker");
    revalidatePath("/admin/gallery");

    return {
      success: true,
      message: isApproved
        ? "বিষয়টি অনুমোদন করে ওয়েবসাইটে প্রকাশ করা হয়েছে।"
        : "বিষয়টি প্রত্যাখ্যান (অপ্রকাশিত) করা হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

/* ============================================================================
 * 1. HERO BANNER
 * ========================================================================== */
export async function saveHeroBannerAction(payload: {
  id?: string;
  badge_text: string;
  title: string;
  subtitle: string;
  description: string;
  background_image_url: string;
  slider_images?: string[];
  hero_mode?: "slider" | "single";
  slider_autoplay?: boolean;
  include_default_slides?: boolean;
  overlay_opacity: number;
  cta_about_label: string;
  cta_news_label: string;
  cta_contact_label: string;
  popup?: HeroPopupConfig | null;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageHero(session.profile)) {
    return { success: false, message: "হিরো ব্যানার পরিবর্তনের অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase কনফিগার করা হয়নি।" };

  const title = payload.title.trim();
  if (!title) {
    return { success: false, message: "হিরো ব্যানারের মূল শিরোনাম আবশ্যক।" };
  }

  const normalizedSlides = Array.isArray(payload.slider_images)
    ? Array.from(
        new Set(
          payload.slider_images
            .map((url) => (typeof url === "string" ? url.trim() : ""))
            .filter(Boolean)
        )
      )
    : [];

  const now = new Date().toISOString();
  const rawPopup = payload.popup;
  const safeCtaUrl = (() => {
    const raw = (rawPopup?.cta_url ?? "").trim();
    if (!raw) return "";
    if (raw.startsWith("/") || /^https?:\/\//i.test(raw)) return raw;
    return "";
  })();
  const sanitizedPopup: HeroPopupConfig | undefined = rawPopup
    ? {
        enabled: Boolean(rawPopup.enabled),
        mode:
          rawPopup.mode === "image" ||
          rawPopup.mode === "text" ||
          rawPopup.mode === "ad" ||
          rawPopup.mode === "mixed"
            ? rawPopup.mode
            : "mixed",
        title: (rawPopup.title ?? "").trim().slice(0, 140),
        body: (rawPopup.body ?? "").trim().slice(0, 1200),
        image_url: (rawPopup.image_url ?? "").trim() || null,
        badge_label: (rawPopup.badge_label ?? "").trim().slice(0, 40),
        cta_label: (rawPopup.cta_label ?? "").trim().slice(0, 40),
        cta_url: safeCtaUrl.slice(0, 500),
        frequency:
          rawPopup.frequency === "once_per_day" ||
          rawPopup.frequency === "always"
            ? rawPopup.frequency
            : "once_per_session",
        delay_seconds: Math.min(
          10,
          Math.max(0, Math.round(Number(rawPopup.delay_seconds) || 1))
        ),
        updated_at: now,
      }
    : undefined;

  const record: Record<string, unknown> = {
    badge_text: payload.badge_text.trim() || null,
    title,
    subtitle: payload.subtitle.trim() || null,
    description: payload.description.trim() || null,
    background_image_url: payload.background_image_url.trim() || null,
    slider_images: normalizedSlides,
    hero_mode: payload.hero_mode === "single" ? "single" : "slider",
    slider_autoplay: payload.slider_autoplay ?? true,
    include_default_slides: payload.include_default_slides ?? true,
    overlay_opacity: Math.min(
      0.95,
      Math.max(0.2, Number(payload.overlay_opacity) || 0.78)
    ),
    cta_about_label: payload.cta_about_label.trim() || "আমাদের সম্পর্কে",
    cta_news_label: payload.cta_news_label.trim() || "সর্বশেষ সংবাদ",
    cta_contact_label: payload.cta_contact_label.trim() || "যোগাযোগ করুন",
    ...(sanitizedPopup ? { popup: sanitizedPopup } : {}),
    is_active: true,
    updated_at: now,
    updated_by: session.userId,
  };

  try {
    if (!isSuperAdmin(session.profile)) {
      return await queueSuperAdminRequest(db, session, {
        actionType: "save_hero",
        moduleLabel: "হিরো ব্যানার",
        actionLabel: "হিরো ব্যানার ও স্লাইডার হালনাগাদ",
        targetCollection: "hero_settings",
        targetId: payload.id || "main",
        targetTitle: title,
        payload: { record },
      });
    }

    if (payload.id) {
      await db.collection("hero_settings").doc(payload.id).update(record);
    } else {
      await db.collection("hero_settings").doc("main").set({
        ...record,
        created_at: now,
      });
    }
    invalidatePublicTags("public-hero");
    revalidatePath("/");
    revalidatePath("/admin/hero");
    return { success: true, message: "হিরো ব্যানার সফলভাবে সংরক্ষণ করা হয়েছে।" };
  } catch (err) {
    return { success: false, message: `সংরক্ষণ ব্যর্থ হয়েছে: ${errMsg(err)}` };
  }
}

function revalidateTickerConsumers() {
  revalidatePublicSite();
  revalidatePath("/admin/ticker");
  revalidatePath("/admin/news");
  revalidatePath("/admin/notices");
  revalidatePath("/admin", "layout");
  revalidatePath("/admin");
}

/* ============================================================================
 * 2. SLIDING ANNOUNCEMENT TICKER
 * ========================================================================== */
export async function upsertTickerAction(payload: {
  id?: string;
  text: string;
  tag: string;
  link_url: string;
  is_active: boolean;
  display_order: number;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessTicker(session.profile)) {
    return { success: false, message: "এই অংশে আপনার অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const text = payload.text.trim();
  if (!text) {
    return { success: false, message: "ঘোষণার টেক্সট লিখুন।" };
  }

  const now = new Date().toISOString();
  const approval = buildPublishAndApprovalMeta(session, payload.is_active, now);

  const record = {
    text,
    tag: payload.tag.trim() || "ঘোষণা",
    link_url: payload.link_url.trim() || null,
    is_active: approval.isPublished,
    display_order: Number(payload.display_order) || 0,
    updated_at: now,
    ...approval.fields,
  };

  try {
    if (payload.id) {
      await db.collection("ticker_messages").doc(payload.id).update(record);
    } else {
      await db.collection("ticker_messages").add({
        ...record,
        created_at: now,
      });
    }
    revalidateTickerConsumers();
    return {
      success: true,
      message: approval.pendingNotice || "টিকার ঘোষণা সংরক্ষিত হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function toggleTickerAction(
  id: string,
  is_active: boolean
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessTicker(session.profile) && !canApproveContent(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  if (!isSuperAdmin(session.profile)) {
    const snap = await db.collection("ticker_messages").doc(id).get();
    const title = String(snap.data()?.text ?? id).slice(0, 60);
    return queueSuperAdminRequest(db, session, {
      actionType: "toggle_publish_ticker",
      moduleLabel: "চলমান ঘোষণা বার",
      actionLabel: is_active ? "ঘোষণা চালু করার অনুরোধ" : "ঘোষণা বন্ধ করার অনুরোধ",
      targetCollection: "ticker_messages",
      targetId: id,
      targetTitle: title,
      payload: { updates: { is_active } },
    });
  }

  const now = new Date().toISOString();
  try {
    await db.collection("ticker_messages").doc(id).update({
      is_active,
      approval_status: is_active ? "approved" : "approved",
      reviewed_by_name: session.profile.full_name,
      reviewed_at: now,
      updated_at: now,
    });
    revalidateTickerConsumers();
    return { success: true, message: "টিকার স্ট্যাটাস আপডেট হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function deleteTickerAction(id: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessTicker(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    const docRef = db.collection("ticker_messages").doc(id);
    if (!isSuperAdmin(session.profile)) {
      const snap = await docRef.get();
      const title = String(snap.data()?.text ?? id).slice(0, 60);
      return await queueSuperAdminRequest(db, session, {
        actionType: "delete_ticker",
        moduleLabel: "চলমান ঘোষণা বার",
        actionLabel: "ঘোষণা বার্তা মুছে ফেলা",
        targetCollection: "ticker_messages",
        targetId: id,
        targetTitle: title,
      });
    }
    await docRef.delete();
    await resolvePendingRequestsForTarget(db, session, "ticker_messages", id);
    revalidateTickerConsumers();
    return { success: true, message: "টিকার বার্তা মুছে ফেলা হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

/**
 * Super Admin 1-click toggle to push or remove a News, Notice, or Program headline
 * directly in the public sliding announcement ticker (`ticker_messages`).
 */
export async function toggleHeadlineInTickerAction(payload: {
  title: string;
  tag: string;
  linkUrl: string;
}): Promise<TickerToggleActionResult> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.profile)) {
    return {
      success: false,
      message:
        "শুধুমাত্র সুপার এডমিন সরাসরি ঘোষণা স্লাইডারে শিরোনাম পাঠাতে পারবেন।",
    };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const text = payload.title.trim();
  const tag = payload.tag.trim() || "ঘোষণা";
  const rawLink = payload.linkUrl.trim();
  const targetNorm = normalizeTickerLink(rawLink);
  if (!text || !targetNorm) {
    return { success: false, message: "শিরোনাম বা লিংক সঠিক নয়।" };
  }

  const now = new Date().toISOString();
  const submitterDesignation =
    session.profile.designation || getRoleLabelBn(session.profile.role);

  try {
    const snap = await db.collection("ticker_messages").get();
    let minOrder = 1;
    const matchingDocs: FirebaseFirestore.QueryDocumentSnapshot[] = [];

    for (const doc of snap.docs) {
      const data = doc.data();
      const orderVal = Number(data.display_order ?? 0);
      if (Number.isFinite(orderVal) && orderVal < minOrder) {
        minOrder = orderVal;
      }
      if (normalizeTickerLink(String(data.link_url ?? "")) === targetNorm) {
        matchingDocs.push(doc);
      }
    }

    const activeMatches = matchingDocs.filter(
      (doc) => Boolean(doc.data().is_active) === true
    );

    if (activeMatches.length > 0) {
      const batch = db.batch();
      for (const doc of activeMatches) {
        batch.update(doc.ref, {
          is_active: false,
          reviewed_by_name: session.profile.full_name,
          reviewed_at: now,
          updated_at: now,
        });
      }
      await batch.commit();
      revalidateTickerConsumers();
      return {
        success: true,
        inTicker: false,
        message: "শিরোনামটি চলমান ঘোষণা স্লাইডার থেকে সরানো হয়েছে।",
      };
    }

    const nextOrder = minOrder <= 0 ? minOrder - 1 : 0;

    if (matchingDocs.length > 0) {
      await matchingDocs[0].ref.update({
        text,
        tag,
        link_url: rawLink,
        is_active: true,
        display_order: nextOrder,
        approval_status: "approved",
        reviewed_by_name: session.profile.full_name,
        reviewed_at: now,
        updated_at: now,
      });
    } else {
      await db.collection("ticker_messages").add({
        text,
        tag,
        link_url: rawLink,
        is_active: true,
        display_order: nextOrder,
        approval_status: "approved",
        submitted_by_id: session.userId,
        submitted_by_name: session.profile.full_name,
        submitted_by_designation: submitterDesignation,
        reviewed_by_name: session.profile.full_name,
        reviewed_at: now,
        created_at: now,
        updated_at: now,
      });
    }

    revalidateTickerConsumers();
    return {
      success: true,
      inTicker: true,
      message: "শিরোনামটি চলমান ঘোষণা স্লাইডারে পাঠানো হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

/* ============================================================================
 * 3. NEWS & UPDATES (Press Secretary / Admin / Super Admin)
 * ========================================================================== */
export async function upsertNewsAction(payload: {
  id?: string;
  title: string;
  slug?: string;
  excerpt: string;
  content: string;
  category: NewsCategory;
  thumbnail_url: string;
  is_featured: boolean;
  is_published: boolean;
  author_name: string;
  seo_title_en?: string;
  seo_description_en?: string;
  seo_keywords_text?: string;
  seo_manual?: boolean;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessNews(session.profile)) {
    return {
      success: false,
      message: "সংবাদ ব্যবস্থাপনার অনুমতি আপনার অ্যাকাউন্টে সক্রিয় নেই।",
    };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const title = payload.title.trim();
  const excerpt = payload.excerpt.trim();
  const rawContent = payload.content.trim();
  const content = renderArticleContentToHtml(rawContent);
  const plainBody = stripHtmlToPlainText(content);
  const hasImageInBody = /<img\b/i.test(content);
  const category = (payload.category ?? "").trim().slice(0, 60);
  if (!title || !excerpt || (!plainBody && !hasImageInBody)) {
    return {
      success: false,
      message: "শিরোনাম, সংক্ষিপ্ত বিবরণ এবং মূল সংবাদ অবশ্যই পূরণ করতে হবে।",
    };
  }
  if (!category) {
    return {
      success: false,
      message: "সংবাদের একটি বিভাগ (Category) নির্বাচন করুন বা লিখুন।",
    };
  }

  const customSlug = payload.slug?.trim()
    ? sanitizeCustomSlug(payload.slug)
    : "";

  const manualTitleEn = (payload.seo_title_en ?? "").trim().slice(0, 140);
  const manualDescEn = (payload.seo_description_en ?? "").trim().slice(0, 220);
  const manualKeywords = Array.from(
    new Set(
      (payload.seo_keywords_text ?? "")
        .split(/[,|\n]+/)
        .map((k) => k.trim().slice(0, 60))
        .filter(Boolean)
    )
  ).slice(0, 10);

  let finalSeoTitleEn: string | null = null;
  let finalSeoDescEn: string | null = null;
  let finalSeoKeywords: string[] = [];
  let autoSlugSource = "";

  if (payload.seo_manual) {
    // Respect exact manual admin SEO inputs instead of overwriting with generic fallback text
    finalSeoTitleEn = manualTitleEn || null;
    finalSeoDescEn = manualDescEn || null;
    finalSeoKeywords = manualKeywords;
    autoSlugSource = manualTitleEn ? sanitizeCustomSlug(manualTitleEn) : "";
  } else {
    const seoMeta = await generateBilingualSeoMeta({
      type: "news",
      title,
      summary: excerpt,
      body: plainBody || excerpt,
      category,
    });
    finalSeoTitleEn = manualTitleEn || seoMeta.titleEn;
    finalSeoDescEn = manualDescEn || seoMeta.descriptionEn;
    finalSeoKeywords =
      manualKeywords.length > 0 ? manualKeywords : seoMeta.keywords;
    autoSlugSource = manualTitleEn
      ? sanitizeCustomSlug(manualTitleEn)
      : seoMeta.slugEn;
  }

  const suffix = Date.now().toString(36).slice(-4);
  const slug =
    customSlug ||
    (!payload.id && autoSlugSource.length >= 4
      ? `${autoSlugSource.slice(0, 64)}-${suffix}`
      : createSlug(title));

  const now = new Date().toISOString();
  const approval = buildPublishAndApprovalMeta(session, payload.is_published, now);

  try {
    if (payload.id) {
      const updateData: Record<string, unknown> = {
        title,
        excerpt,
        content,
        category,
        thumbnail_url: payload.thumbnail_url.trim() || null,
        is_featured: payload.is_featured,
        is_published: approval.isPublished,
        author_name: payload.author_name.trim() || session.profile.full_name,
        seo_title_en: finalSeoTitleEn,
        seo_description_en: finalSeoDescEn,
        seo_keywords: finalSeoKeywords,
        updated_at: now,
        ...(approval.isPublished ? { published_at: now } : {}),
        ...approval.fields,
      };
      // Only update slug if user provided a clean custom slug (preserves existing shared URLs)
      if (customSlug) {
        updateData.slug = customSlug;
      }
      await db.collection("news_articles").doc(payload.id).update(updateData);
    } else {
      await db.collection("news_articles").add({
        title,
        slug,
        excerpt,
        content,
        category,
        thumbnail_url: payload.thumbnail_url.trim() || null,
        is_featured: payload.is_featured,
        is_published: approval.isPublished,
        published_at: approval.isPublished ? now : null,
        author_name: payload.author_name.trim() || session.profile.full_name,
        author_id: session.userId,
        views_count: 0,
        seo_title_en: finalSeoTitleEn,
        seo_description_en: finalSeoDescEn,
        seo_keywords: finalSeoKeywords,
        created_at: now,
        updated_at: now,
        ...approval.fields,
      });
    }

    // Auto-persist newly typed custom category so it remains selectable in future posts
    if (!NEWS_CATEGORIES.includes(category)) {
      const catDocId = crypto
        .createHash("sha1")
        .update(category.toLowerCase())
        .digest("hex")
        .slice(0, 20);
      await db.collection("news_categories").doc(catDocId).set(
        {
          name: category,
          created_by_id: session.userId,
          created_by_name: session.profile.full_name,
          updated_at: now,
          created_at: now,
        },
        { merge: true }
      );
    }

    invalidatePublicTags("public-news", "public-stats");
    revalidatePath("/");
    revalidatePath("/news");
    revalidatePath(`/news/${encodeURIComponent(slug)}`);
    revalidatePath("/sitemap.xml");
    revalidatePath("/feed.xml");
    revalidatePath("/admin/news");
    revalidatePath("/admin");
    return {
      success: true,
      message: approval.pendingNotice || "সংবাদটি সফলভাবে সংরক্ষণ করা হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: `সংবাদ সংরক্ষণ ব্যর্থ: ${errMsg(err)}` };
  }
}

export async function toggleNewsPublishAction(
  id: string,
  is_published: boolean
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessNews(session.profile) && !canApproveContent(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const now = new Date().toISOString();
  if (!isSuperAdmin(session.profile)) {
    const snap = await db.collection("news_articles").doc(id).get();
    const title = String(snap.data()?.title ?? id).slice(0, 70);
    return queueSuperAdminRequest(db, session, {
      actionType: "toggle_publish_news",
      moduleLabel: "সংবাদ ও আপডেট",
      actionLabel: is_published ? "সংবাদ প্রকাশ করার অনুরোধ" : "সংবাদ খসড়া করার অনুরোধ",
      targetCollection: "news_articles",
      targetId: id,
      targetTitle: title,
      payload: { updates: { is_published, published_at: is_published ? now : null } },
    });
  }

  try {
    await db.collection("news_articles").doc(id).update({
      is_published,
      ...(is_published ? {} : { is_featured: false }),
      published_at: is_published ? now : null,
      approval_status: "approved",
      reviewed_by_name: session.profile.full_name,
      reviewed_at: now,
      updated_at: now,
    });
    invalidatePublicTags("public-news", "public-stats");
    revalidatePath("/");
    revalidatePath("/news");
    revalidatePath("/sitemap.xml");
    revalidatePath("/feed.xml");
    revalidatePath("/admin/news");
    revalidatePath("/admin");
    return {
      success: true,
      message: is_published
        ? "সংবাদটি অনুমোদন করে প্রকাশ করা হয়েছে।"
        : "সংবাদটি খসড়া হিসেবে সংরক্ষিত হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function toggleNewsFeaturedAction(
  id: string,
  makeFeatured: boolean
): Promise<ActionResult & { featuredId?: string | null }> {
  const session = await requireAdmin();
  if (!canApproveContent(session.profile) && !canAccessNews(session.profile)) {
    return { success: false, message: "প্রধান সংবাদ নির্ধারণের অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    const targetRef = db.collection("news_articles").doc(id);
    const targetSnap = await targetRef.get();
    if (!targetSnap.exists) {
      return { success: false, message: "সংবাদটি খুঁজে পাওয়া যায়নি।" };
    }

    const targetData = targetSnap.data() as {
      is_published?: boolean;
      slug?: string;
    };
    if (makeFeatured && !targetData.is_published) {
      return {
        success: false,
        message: "অপ্রকাশিত সংবাদকে প্রধান সংবাদ করা যাবে না — প্রথমে সংবাদটি প্রকাশ করুন।",
      };
    }

    const now = new Date().toISOString();
    const batch = db.batch();

    if (makeFeatured) {
      // Exclusive logic: remove featured flag from every other article automatically
      const existingFeatured = await db
        .collection("news_articles")
        .where("is_featured", "==", true)
        .get();
      for (const doc of existingFeatured.docs) {
        if (doc.id !== id) {
          batch.update(doc.ref, { is_featured: false, updated_at: now });
        }
      }
      batch.update(targetRef, { is_featured: true, updated_at: now });
    } else {
      batch.update(targetRef, { is_featured: false, updated_at: now });
    }

    await batch.commit();

    invalidatePublicTags("public-news", "public-stats");
    revalidatePath("/");
    revalidatePath("/news");
    if (targetData.slug) {
      revalidatePath(`/news/${encodeURIComponent(targetData.slug)}`);
    }
    revalidatePath("/admin/news");
    revalidatePath("/admin");

    return {
      success: true,
      featuredId: makeFeatured ? id : null,
      message: makeFeatured
        ? "সংবাদটি প্রধান সংবাদ হিসেবে নির্বাচিত হয়েছে — পূর্বের প্রধান চিহ্ন স্বয়ংক্রিয়ভাবে সরে গেছে।"
        : "সংবাদটি প্রধান সংবাদ তালিকা থেকে সরানো হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: `হালনাগাদ ব্যর্থ: ${errMsg(err)}` };
  }
}

export async function deleteNewsAction(id: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessNews(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    const docRef = db.collection("news_articles").doc(id);
    if (!isSuperAdmin(session.profile)) {
      const snap = await docRef.get();
      const title = String(snap.data()?.title ?? id).slice(0, 70);
      return await queueSuperAdminRequest(db, session, {
        actionType: "delete_news",
        moduleLabel: "সংবাদ ও আপডেট",
        actionLabel: "সংবাদ মুছে ফেলা",
        targetCollection: "news_articles",
        targetId: id,
        targetTitle: title,
      });
    }

    await docRef.delete();
    await resolvePendingRequestsForTarget(db, session, "news_articles", id);
    invalidatePublicTags("public-news", "public-stats");
    revalidatePath("/");
    revalidatePath("/news");
    revalidatePath("/sitemap.xml");
    revalidatePath("/feed.xml");
    revalidatePath("/admin/news");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    return { success: true, message: "সংবাদটি মুছে ফেলা হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

/* ============================================================================
 * 4. COMMITTEE MEMBERS
 * ========================================================================== */
export async function upsertMemberAction(payload: {
  id?: string;
  full_name: string;
  designation: string;
  designation_group: string;
  unit_name: string;
  photo_url: string;
  bio: string;
  phone: string;
  email: string;
  facebook_url: string;
  display_order: number;
  is_active: boolean;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageMembers(session.profile)) {
    return { success: false, message: "কমিটি সদস্য ব্যবস্থাপনার অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  if (!payload.full_name.trim() || !payload.designation.trim()) {
    return { success: false, message: "সদস্যের নাম ও পদবি আবশ্যক।" };
  }

  const now = new Date().toISOString();
  const record = {
    full_name: payload.full_name.trim(),
    designation: payload.designation.trim(),
    designation_group: payload.designation_group.trim() || "কার্যনির্বাহী কমিটি",
    unit_name: payload.unit_name.trim() || null,
    photo_url: payload.photo_url.trim() || null,
    bio: payload.bio.trim() || null,
    phone: payload.phone.trim() || null,
    email: payload.email.trim() || null,
    facebook_url: payload.facebook_url.trim() || null,
    display_order: Number(payload.display_order) || 0,
    is_active: payload.is_active,
    updated_at: now,
  };

  try {
    if (!isSuperAdmin(session.profile)) {
      return await queueSuperAdminRequest(db, session, {
        actionType: "upsert_member",
        moduleLabel: "কমিটি ও নেতৃবৃন্দ",
        actionLabel: payload.id ? "কমিটি সদস্য সম্পাদনা" : "নতুন কমিটি সদস্য যোগ",
        targetCollection: "committee_members",
        targetId: payload.id || null,
        targetTitle: `${record.full_name} (${record.designation})`,
        payload: { record },
      });
    }

    if (payload.id) {
      await db.collection("committee_members").doc(payload.id).update(record);
    } else {
      await db.collection("committee_members").add({
        ...record,
        created_at: now,
      });
    }

    invalidatePublicTags("public-members", "public-stats");
    revalidatePath("/");
    revalidatePath("/committee");
    revalidatePath("/leaders");
    revalidatePath("/admin/members");
    revalidatePath("/admin");
    return { success: true, message: "কমিটি সদস্যের তথ্য সংরক্ষিত হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function bulkImportMembersAction(
  rows: Array<{
    full_name: string;
    designation: string;
    designation_group?: string;
    unit_name?: string;
    phone?: string;
    display_order?: number;
  }>
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageMembers(session.profile)) {
    return { success: false, message: "কমিটি সদস্য ব্যবস্থাপনার অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const validRows = rows.filter(
    (r) => r.full_name.trim().length > 0 && r.designation.trim().length > 0
  );
  if (validRows.length === 0) {
    return {
      success: false,
      message: "কমপক্ষে একজন বৈধ সদস্যের নাম ও পদবি দিন।",
    };
  }

  try {
    const existingCountSnap = await db.collection("committee_members").count().get();
    const startOrder = existingCountSnap.data().count + 1;
    const now = new Date().toISOString();
    const preparedItems = validRows.map((row, idx) => ({
      full_name: row.full_name.trim(),
      designation: row.designation.trim(),
      designation_group:
        row.designation_group?.trim() || "সাংগঠনিক ও সম্পাদকীয় মণ্ডলী",
      unit_name: row.unit_name?.trim() || null,
      photo_url: null,
      bio: null,
      phone: row.phone?.trim() || null,
      email: null,
      facebook_url: null,
      display_order: row.display_order ?? startOrder + idx,
      is_active: true,
    }));

    if (!isSuperAdmin(session.profile)) {
      return await queueSuperAdminRequest(db, session, {
        actionType: "bulk_import_members",
        moduleLabel: "কমিটি ও নেতৃবৃন্দ",
        actionLabel: `${preparedItems.length} জন সদস্য বাল্ক ইমপোর্ট`,
        targetCollection: "committee_members",
        targetId: null,
        targetTitle: `${preparedItems[0]?.full_name ?? "সদস্য"} সহ ${preparedItems.length} জন`,
        payload: { items: preparedItems },
      });
    }

    const batch = db.batch();
    for (const item of preparedItems) {
      const ref = db.collection("committee_members").doc();
      batch.set(ref, {
        ...item,
        created_at: now,
        updated_at: now,
      });
    }

    await batch.commit();
    invalidatePublicTags("public-members", "public-stats");
    revalidatePath("/");
    revalidatePath("/committee");
    revalidatePath("/leaders");
    revalidatePath("/admin/members");
    revalidatePath("/admin");
    return {
      success: true,
      message: `${validRows.length} জন সদস্য সফলভাবে ইমপোর্ট করা হয়েছে।`,
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function updateMemberPhotoAction(
  id: string,
  photo_url: string
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageMembers(session.profile)) {
    return { success: false, message: "সদস্যের ছবি পরিবর্তনের অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    if (!isSuperAdmin(session.profile)) {
      const snap = await db.collection("committee_members").doc(id).get();
      const name = String(snap.data()?.full_name ?? id);
      return await queueSuperAdminRequest(db, session, {
        actionType: "update_member_photo",
        moduleLabel: "কমিটি ও নেতৃবৃন্দ",
        actionLabel: "সদস্যের ছবি পরিবর্তন",
        targetCollection: "committee_members",
        targetId: id,
        targetTitle: name,
        payload: { photo_url: photo_url.trim() || null },
      });
    }

    await db
      .collection("committee_members")
      .doc(id)
      .update({
        photo_url: photo_url.trim() || null,
        updated_at: new Date().toISOString(),
      });
    invalidatePublicTags("public-members");
    revalidatePath("/");
    revalidatePath("/committee");
    revalidatePath("/leaders");
    revalidatePath("/admin/members");
    return { success: true, message: "সদস্যের ছবি সফলভাবে আপডেট হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function reorderMemberOrderAction(
  orderedIds: string[]
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageMembers(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  if (!isSuperAdmin(session.profile)) {
    return queueSuperAdminRequest(db, session, {
      actionType: "reorder_members",
      moduleLabel: "কমিটি ও নেতৃবৃন্দ",
      actionLabel: "সদস্য তালিকা ক্রম পরিবর্তন",
      targetCollection: "committee_members",
      targetId: "order",
      targetTitle: `${orderedIds.length} জন সদস্যের ক্রম`,
      payload: { orderedIds },
    });
  }

  const batch = db.batch();
  const now = new Date().toISOString();
  orderedIds.forEach((id, idx) => {
    const ref = db.collection("committee_members").doc(id);
    batch.update(ref, { display_order: idx + 1, updated_at: now });
  });
  await batch.commit();

  invalidatePublicTags("public-members");
  revalidatePath("/");
  revalidatePath("/committee");
  revalidatePath("/leaders");
  revalidatePath("/admin/members");
  return { success: true, message: "সদস্যদের ক্রম আপডেট করা হয়েছে।" };
}

export async function deleteMemberAction(id: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageMembers(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    if (!isSuperAdmin(session.profile)) {
      const snap = await db.collection("committee_members").doc(id).get();
      const name = String(snap.data()?.full_name ?? id);
      return await queueSuperAdminRequest(db, session, {
        actionType: "delete_member",
        moduleLabel: "কমিটি ও নেতৃবৃন্দ",
        actionLabel: "কমিটি সদস্য অপসারণ",
        targetCollection: "committee_members",
        targetId: id,
        targetTitle: name,
      });
    }

    await db.collection("committee_members").doc(id).delete();
    await resolvePendingRequestsForTarget(db, session, "committee_members", id);
    invalidatePublicTags("public-members", "public-stats");
    revalidatePath("/");
    revalidatePath("/committee");
    revalidatePath("/leaders");
    revalidatePath("/admin/members");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    return { success: true, message: "কমিটি সদস্য অপসারণ করা হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

/* ============================================================================
 * 5. NOTICES & PROGRAMS (Office Secretary / Admin / Super Admin)
 * ========================================================================== */
export async function upsertNoticeAction(payload: {
  id?: string;
  notice_number: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  priority: NoticePriority;
  attachment_url: string;
  is_published: boolean;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessNoticesPrograms(session.profile)) {
    return {
      success: false,
      message: "নোটিশ ব্যবস্থাপনার অনুমতি আপনার অ্যাকাউন্টে সক্রিয় নেই।",
    };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  if (!payload.title.trim() || !payload.content.trim()) {
    return { success: false, message: "নোটিশের শিরোনাম ও বিবরণ লিখুন।" };
  }

  const now = new Date().toISOString();
  const approval = buildPublishAndApprovalMeta(session, payload.is_published, now);
  const cleanTitle = payload.title.trim();
  const cleanSummary = payload.summary.trim() || null;
  const cleanContent = payload.content.trim();
  const cleanCategory = payload.category.trim() || "সাংগঠনিক নোটিশ";
  const noticeSeo = await generateBilingualSeoMeta({
    type: "notice",
    title: cleanTitle,
    summary: cleanSummary || cleanContent.slice(0, 220),
    body: cleanContent,
    category: cleanCategory,
  });

  const record = {
    notice_number: payload.notice_number.trim() || null,
    title: cleanTitle,
    summary: cleanSummary,
    content: cleanContent,
    category: cleanCategory,
    priority: payload.priority,
    attachment_url: payload.attachment_url.trim() || null,
    is_published: approval.isPublished,
    published_at: now,
    seo_title_en: noticeSeo.titleEn,
    seo_description_en: noticeSeo.descriptionEn,
    seo_keywords: noticeSeo.keywords,
    updated_at: now,
    ...approval.fields,
  };

  try {
    if (payload.id) {
      await db.collection("notices").doc(payload.id).update(record);
    } else {
      await db.collection("notices").add({ ...record, created_at: now });
    }
    invalidatePublicTags("public-notices", "public-stats");
    revalidatePath("/");
    revalidatePath("/notices");
    if (payload.id) {
      revalidatePath(`/notices/${encodeURIComponent(payload.id)}`);
    }
    revalidatePath("/sitemap.xml");
    revalidatePath("/feed.xml");
    revalidatePath("/admin/notices");
    revalidatePath("/admin");
    return {
      success: true,
      message: approval.pendingNotice || "নোটিশ সংরক্ষিত হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function deleteNoticeAction(id: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessNoticesPrograms(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    const docRef = db.collection("notices").doc(id);
    if (!isSuperAdmin(session.profile)) {
      const snap = await docRef.get();
      const title = String(snap.data()?.title ?? id).slice(0, 70);
      return await queueSuperAdminRequest(db, session, {
        actionType: "delete_notice",
        moduleLabel: "নোটিশ ও কর্মসূচি",
        actionLabel: "নোটিশ মুছে ফেলা",
        targetCollection: "notices",
        targetId: id,
        targetTitle: title,
      });
    }

    await docRef.delete();
    await resolvePendingRequestsForTarget(db, session, "notices", id);
    invalidatePublicTags("public-notices", "public-stats");
    revalidatePath("/");
    revalidatePath("/notices");
    revalidatePath(`/notices/${encodeURIComponent(id)}`);
    revalidatePath("/sitemap.xml");
    revalidatePath("/feed.xml");
    revalidatePath("/admin/notices");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    return { success: true, message: "নোটিশ মুছে ফেলা হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function upsertProgramAction(payload: {
  id?: string;
  title: string;
  description: string;
  program_date: string;
  time_label: string;
  venue: string;
  category: string;
  status: ProgramStatus;
  image_url: string;
  organizer: string;
  is_published: boolean;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessNoticesPrograms(session.profile)) {
    return {
      success: false,
      message: "কর্মসূচি ব্যবস্থাপনার অনুমতি আপনার অ্যাকাউন্টে সক্রিয় নেই।",
    };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  if (!payload.title.trim() || !payload.venue.trim() || !payload.program_date) {
    return {
      success: false,
      message: "কর্মসূচির শিরোনাম, তারিখ ও স্থান অবশ্যই উল্লেখ করুন।",
    };
  }

  const now = new Date().toISOString();
  const approval = buildPublishAndApprovalMeta(session, payload.is_published, now);
  const cleanTitle = payload.title.trim();
  const cleanDesc = payload.description.trim() || cleanTitle;
  const cleanCategory = payload.category.trim() || "সাংগঠনিক কর্মসূচি";
  const cleanVenue = payload.venue.trim();
  const programSeo = await generateBilingualSeoMeta({
    type: "program",
    title: cleanTitle,
    summary: cleanDesc,
    body: cleanDesc,
    category: cleanCategory,
    venue: cleanVenue,
  });

  const record = {
    title: cleanTitle,
    description: cleanDesc,
    program_date: new Date(payload.program_date).toISOString(),
    time_label: payload.time_label.trim() || null,
    venue: cleanVenue,
    category: cleanCategory,
    status: payload.status,
    image_url: payload.image_url.trim() || null,
    organizer: payload.organizer.trim() || "এনসিপি বাকলিয়া থানা কমিটি",
    is_published: approval.isPublished,
    seo_title_en: programSeo.titleEn,
    seo_description_en: programSeo.descriptionEn,
    seo_keywords: programSeo.keywords,
    updated_at: now,
    ...approval.fields,
  };

  try {
    if (payload.id) {
      await db.collection("programs").doc(payload.id).update(record);
    } else {
      await db.collection("programs").add({ ...record, created_at: now });
    }
    invalidatePublicTags("public-programs", "public-stats");
    revalidatePath("/");
    revalidatePath("/programs");
    if (payload.id) {
      revalidatePath(`/programs/${encodeURIComponent(payload.id)}`);
    }
    revalidatePath("/sitemap.xml");
    revalidatePath("/admin/notices");
    revalidatePath("/admin");
    return {
      success: true,
      message: approval.pendingNotice || "কর্মসূচি সংরক্ষিত হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function deleteProgramAction(id: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessNoticesPrograms(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    const docRef = db.collection("programs").doc(id);
    if (!isSuperAdmin(session.profile)) {
      const snap = await docRef.get();
      const title = String(snap.data()?.title ?? id).slice(0, 70);
      return await queueSuperAdminRequest(db, session, {
        actionType: "delete_program",
        moduleLabel: "নোটিশ ও কর্মসূচি",
        actionLabel: "কর্মসূচি মুছে ফেলা",
        targetCollection: "programs",
        targetId: id,
        targetTitle: title,
      });
    }

    await docRef.delete();
    await resolvePendingRequestsForTarget(db, session, "programs", id);
    invalidatePublicTags("public-programs", "public-stats");
    revalidatePath("/");
    revalidatePath("/programs");
    revalidatePath(`/programs/${encodeURIComponent(id)}`);
    revalidatePath("/sitemap.xml");
    revalidatePath("/admin/notices");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    return { success: true, message: "কর্মসূচি মুছে ফেলা হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

/* ============================================================================
 * 6. GALLERY (Press Secretary / Admin / Super Admin)
 * ========================================================================== */
export async function createGalleryImageAction(payload: {
  title: string;
  caption: string;
  category: string;
  image_url: string;
  event_date: string;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessGallery(session.profile)) {
    return {
      success: false,
      message: "ফটো গ্যালারি ব্যবস্থাপনার অনুমতি আপনার অ্যাকাউন্টে সক্রিয় নেই।",
    };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  if (!payload.title.trim() || !payload.image_url.trim()) {
    return { success: false, message: "ছবির শিরোনাম ও ছবি আপলোড আবশ্যক।" };
  }

  const now = new Date().toISOString();
  const approval = buildPublishAndApprovalMeta(session, true, now);

  try {
    await db.collection("gallery_images").add({
      title: payload.title.trim(),
      caption: payload.caption.trim() || null,
      category: payload.category.trim() || "সাংগঠনিক কার্যক্রম",
      image_url: payload.image_url.trim(),
      event_date: payload.event_date || null,
      display_order: 0,
      is_published: approval.isPublished,
      created_at: now,
      ...approval.fields,
    });

    invalidatePublicTags("public-gallery");
    revalidatePath("/");
    revalidatePath("/gallery");
    revalidatePath("/sitemap.xml");
    revalidatePath("/admin/gallery");
    revalidatePath("/admin");
    return {
      success: true,
      message: approval.pendingNotice || "গ্যালারিতে ছবি যুক্ত হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function toggleGalleryPublishAction(
  id: string,
  is_published: boolean
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessGallery(session.profile) && !canApproveContent(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  if (!isSuperAdmin(session.profile)) {
    const snap = await db.collection("gallery_images").doc(id).get();
    const title = String(snap.data()?.title ?? id).slice(0, 60);
    return queueSuperAdminRequest(db, session, {
      actionType: "toggle_publish_gallery",
      moduleLabel: "ফটো গ্যালারি",
      actionLabel: is_published ? "ছবি প্রকাশের অনুরোধ" : "ছবি লুকানোর অনুরোধ",
      targetCollection: "gallery_images",
      targetId: id,
      targetTitle: title,
      payload: { updates: { is_published } },
    });
  }

  const now = new Date().toISOString();
  try {
    await db.collection("gallery_images").doc(id).update({
      is_published,
      approval_status: "approved",
      reviewed_by_name: session.profile.full_name,
      reviewed_at: now,
    });
    invalidatePublicTags("public-gallery");
    revalidatePath("/");
    revalidatePath("/gallery");
    revalidatePath("/sitemap.xml");
    revalidatePath("/admin/gallery");
    revalidatePath("/admin");
    return { success: true, message: "গ্যালারি স্ট্যাটাস আপডেট হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function deleteGalleryImageAction(id: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessGallery(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    const docRef = db.collection("gallery_images").doc(id);
    if (!isSuperAdmin(session.profile)) {
      const snap = await docRef.get();
      const title = String(snap.data()?.title ?? id).slice(0, 60);
      return await queueSuperAdminRequest(db, session, {
        actionType: "delete_gallery",
        moduleLabel: "ফটো গ্যালারি",
        actionLabel: "গ্যালারি ছবি মুছে ফেলা",
        targetCollection: "gallery_images",
        targetId: id,
        targetTitle: title,
      });
    }

    await docRef.delete();
    await resolvePendingRequestsForTarget(db, session, "gallery_images", id);
    invalidatePublicTags("public-gallery");
    revalidatePath("/");
    revalidatePath("/gallery");
    revalidatePath(`/gallery/${encodeURIComponent(id)}`);
    revalidatePath("/sitemap.xml");
    revalidatePath("/admin/gallery");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    return { success: true, message: "ছবি মুছে ফেলা হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

/* ============================================================================
 * 7. SITE SETTINGS (Contact, Socials, About, Committee Intro)
 * ========================================================================== */
export async function saveSiteSettingsAction(payload: {
  organization_name_bn: string;
  organization_name_en: string;
  committee_name_bn: string;
  committee_name_en: string;
  location_bn: string;
  location_en: string;
  email: string;
  website: string;
  phone: string;
  office_address_bn: string;
  office_hours_bn: string;
  facebook_url: string;
  youtube_url: string;
  twitter_url: string;
  instagram_url: string;
  about_title_bn: string;
  about_subtitle_bn: string;
  about_content_bn: string;
  mission_bn: string;
  vision_bn: string;
  core_values_json: string;
  committee_intro_title_bn: string;
  committee_intro_content_bn: string;
  committee_units_json: string;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageSiteConfig(session.profile)) {
    return { success: false, message: "সেটিংস পরিবর্তনের অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  let coreValues: unknown = [];
  let committeeUnits: unknown = [];
  try {
    coreValues = payload.core_values_json.trim()
      ? JSON.parse(payload.core_values_json)
      : [];
    committeeUnits = payload.committee_units_json.trim()
      ? JSON.parse(payload.committee_units_json)
      : [];
  } catch {
    return {
      success: false,
      message: "মূলনীতি বা ওয়ার্ড ইউনিটের JSON ফরম্যাট সঠিক নয়।",
    };
  }

  const settingsRecord = {
    organization_name_bn:
      payload.organization_name_bn.trim() || "জাতীয় নাগরিক পার্টি (এনসিপি)",
    organization_name_en:
      payload.organization_name_en.trim() || "National Citizen Party (NCP)",
    committee_name_bn:
      payload.committee_name_bn.trim() || "বাকলিয়া থানা কমিটি",
    committee_name_en:
      payload.committee_name_en.trim() || "Bakalia Thana Committee",
    location_bn:
      payload.location_bn.trim() || "চট্টগ্রাম মহানগর, বাংলাদেশ",
    location_en:
      payload.location_en.trim() || "Chattogram Metropolitan, Bangladesh",
    email: payload.email.trim() || "ncpbakalia@gmail.com",
    website: resolveOfficialWebsiteHost(payload.website),
    phone: payload.phone.trim() || null,
    office_address_bn: payload.office_address_bn.trim() || null,
    office_hours_bn: payload.office_hours_bn.trim() || null,
    facebook_url: payload.facebook_url.trim() || null,
    youtube_url: payload.youtube_url.trim() || null,
    twitter_url: payload.twitter_url.trim() || null,
    instagram_url: payload.instagram_url.trim() || null,
    about_title_bn: payload.about_title_bn.trim() || null,
    about_subtitle_bn: payload.about_subtitle_bn.trim() || null,
    about_content_bn: payload.about_content_bn.trim() || null,
    mission_bn: payload.mission_bn.trim() || null,
    vision_bn: payload.vision_bn.trim() || null,
    core_values: coreValues,
    committee_intro_title_bn: payload.committee_intro_title_bn.trim() || null,
    committee_intro_content_bn: payload.committee_intro_content_bn.trim() || null,
    committee_units: committeeUnits,
    updated_at: new Date().toISOString(),
    updated_by: session.userId,
  };

  try {
    if (!isSuperAdmin(session.profile)) {
      return await queueSuperAdminRequest(db, session, {
        actionType: "save_settings",
        moduleLabel: "সাইট সেটিংস ও পরিচিতি",
        actionLabel: "সাইট সেটিংস হালনাগাদ",
        targetCollection: "site_settings",
        targetId: "main",
        targetTitle: settingsRecord.organization_name_bn,
        payload: { record: settingsRecord },
      });
    }

    await db
      .collection("site_settings")
      .doc("main")
      .set(settingsRecord, { merge: true });

    revalidatePublicSite();
    revalidatePath("/admin/settings");
    return { success: true, message: "ওয়েবসাইট সেটিংস সফলভাবে সংরক্ষিত হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

/* ============================================================================
 * 8. CONTACT MESSAGES & SUPER ADMIN USER MANAGEMENT
 * ========================================================================== */
export async function updateMessageStatusAction(
  id: string,
  status: ContactMessageStatus
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessMessages(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    await db.collection("contact_messages").doc(id).update({ status });
    updateTag("admin-badges");
    updateTag("admin-summary");
    revalidatePath("/admin/messages");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    return { success: true, message: "স্ট্যাটাস হালনাগাদ হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function replyToContactMessageAction(payload: {
  id: string;
  reply_message: string;
  channel: "email" | "phone" | "whatsapp" | "note";
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessMessages(session.profile)) {
    return { success: false, message: "অনুমতি নেই।" };
  }
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const replyBody = payload.reply_message.trim();
  if (replyBody.length < 2) {
    return { success: false, message: "উত্তর লিখুন।" };
  }

  try {
    const docRef = db.collection("contact_messages").doc(payload.id);
    const snap = await docRef.get();
    if (!snap.exists) {
      return { success: false, message: "বার্তা পাওয়া যায়নি।" };
    }

    const msg = snap.data() as {
      name: string;
      email?: string | null;
      subject: string;
      message: string;
    };

    if (payload.channel === "email") {
      const recipientEmail = (msg.email ?? "").trim();
      if (!recipientEmail || !recipientEmail.includes("@")) {
        return {
          success: false,
          message: "প্রেরকের ইমেইল ঠিকানা নেই।",
        };
      }

      const siteSnap = await db.collection("site_settings").doc("main").get();
      const orgReplyTo = String(siteSnap.data()?.email ?? "").trim() || undefined;
      const responderRole =
        session.profile.designation || getRoleLabelBn(session.profile.role);

      const sent = await sendContactReplyEmail(db, {
        to: recipientEmail,
        recipientName: msg.name || "নাগরিক",
        originalSubject: msg.subject,
        originalMessage: msg.message,
        replyBody,
        responderName: session.profile.full_name,
        responderRole,
        replyToEmail: orgReplyTo,
      });

      if (!sent.ok) {
        return {
          success: false,
          message: `ইমেইল পাঠানো যায়নি: ${sent.error}`,
        };
      }
    }

    await docRef.update({
      status: "replied",
      reply_note: replyBody,
      reply_channel: payload.channel,
      replied_by_name: session.profile.full_name,
      replied_at: new Date().toISOString(),
    });

    updateTag("admin-badges");
    updateTag("admin-summary");
    revalidatePath("/admin/messages");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");

    return {
      success: true,
      message:
        payload.channel === "email"
          ? `${msg.email} ঠিকানায় উত্তর পাঠানো হয়েছে।`
          : "উত্তর সংরক্ষণ করা হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function deleteContactMessageAction(
  id: string
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canAccessMessages(session.profile) && !isSuperAdmin(session.profile)) {
    return { success: false, message: "বার্তা মুছে ফেলার অনুমতি নেই।" };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    if (!isSuperAdmin(session.profile)) {
      const snap = await db.collection("contact_messages").doc(id).get();
      const subj = String(snap.data()?.subject ?? snap.data()?.name ?? id).slice(0, 60);
      return await queueSuperAdminRequest(db, session, {
        actionType: "delete_message",
        moduleLabel: "নাগরিক বার্তা",
        actionLabel: "বার্তা মুছে ফেলা",
        targetCollection: "contact_messages",
        targetId: id,
        targetTitle: subj,
      });
    }

    await db.collection("contact_messages").doc(id).delete();
    await resolvePendingRequestsForTarget(db, session, "contact_messages", id);
    updateTag("admin-badges");
    updateTag("admin-summary");
    revalidatePath("/admin/messages");
    revalidatePath("/admin", "layout");
    revalidatePath("/admin");
    return { success: true, message: "বার্তাটি মুছে ফেলা হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

async function refreshSessionCookie(
  uid: string,
  role: AdminRole,
  sessionVersion: number
) {
  const token = createSignedSessionToken(
    uid,
    role,
    SESSION_ABSOLUTE_TTL_MS,
    sessionVersion
  );
  if (!token) return;
  const hdrs = await headers();
  const isHttps = hdrs.get("x-forwarded-proto") === "https";
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    path: "/",
  });
  cookieStore.set(ADMIN_PRESENCE_COOKIE, "1", {
    httpOnly: false,
    secure: isHttps,
    sameSite: "lax",
    path: "/",
  });
}

async function validateUniqueUsername(
  db: FirebaseFirestore.Firestore,
  rawUsername: string,
  excludeUserId?: string
): Promise<{ ok: true; username: string } | { ok: false; message: string }> {
  const username = rawUsername.trim();
  if (username.length < 3 || /\s/.test(username) || username.includes("@")) {
    return {
      ok: false,
      message: "ইউজারনেম কমপক্ষে ৩ অক্ষরের, স্পেস ও '@' বিহীন হতে হবে।",
    };
  }

  const snap = await db.collection("admin_profiles").get();
  const normalizedTarget = username.toLowerCase();
  const taken = snap.docs.some((doc) => {
    if (excludeUserId && doc.id === excludeUserId) return false;
    const existing = String(doc.data().username ?? "").trim().toLowerCase();
    return existing.length > 0 && existing === normalizedTarget;
  });

  if (taken) {
    return {
      ok: false,
      message:
        "এই ইউজারনেমটি ইতিমধ্যেই অন্য ব্যবহারকারী নিয়েছেন (Already taken)। অনুগ্রহ করে ভিন্ন ইউজারনেম দিন।",
    };
  }

  return { ok: true, username };
}

export async function checkUsernameAvailabilityAction(
  rawUsername: string,
  targetUserId?: string
): Promise<{ available: boolean; message: string }> {
  const session = await requireAdmin();
  const db = getAdminFirestore();
  if (!db) {
    return { available: false, message: "Firebase সংযুক্ত নয়।" };
  }

  const canManage = canManageUsers(session.profile);
  const excludeId =
    targetUserId === "__new__" && canManage
      ? undefined
      : targetUserId && canManage
        ? targetUserId
        : session.userId;

  const check = await validateUniqueUsername(db, rawUsername, excludeId);
  return {
    available: check.ok,
    message: check.ok ? "এই ইউজারনেমটি ব্যবহারযোগ্য ✓" : check.message,
  };
}

export async function updateOwnAvatarAction(
  photoUrl: string
): Promise<ActionResult> {
  const session = await requireAdmin();
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  try {
    await db.collection("admin_profiles").doc(session.userId).update({
      photo_url: photoUrl.trim() || null,
      updated_at: new Date().toISOString(),
    });
    revalidatePublicSite();
    revalidatePath("/admin");
    revalidatePath("/admin/account");
    revalidatePath("/admin/users");
    return {
      success: true,
      message: photoUrl.trim()
        ? "আপনার প্রোফাইল ছবি সফলভাবে সংরক্ষণ করা হয়েছে।"
        : "আপনার প্রোফাইল ছবি সরানো হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function updateOwnCredentialsAction(payload: {
  current_password: string;
  new_username: string;
  new_email?: string;
  new_password: string;
  confirm_password: string;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  if (!payload.current_password) {
    return {
      success: false,
      message: "নিরাপত্তার জন্য আপনার বর্তমান পাসওয়ার্ড লিখুন।",
    };
  }

  const userRef = db.collection("admin_profiles").doc(session.userId);
  const userSnap = await userRef.get();
  if (!userSnap.exists) {
    return { success: false, message: "ব্যবহারকারীর প্রোফাইল পাওয়া যায়নি।" };
  }

  const userData = userSnap.data() as {
    username?: string | null;
    email?: string;
    role: AdminRole;
    password_hash?: string;
    password_encrypted?: string;
    session_version?: number;
  };

  let verifiedCurrent = false;
  if (userData.password_hash) {
    verifiedCurrent = verifyPassword(
      payload.current_password,
      userData.password_hash
    );
  }
  if (!verifiedCurrent && !userData.password_hash && userData.email) {
    const apiKey = getFirebaseClientConfig().apiKey;
    if (apiKey) {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: userData.email,
            password: payload.current_password,
            returnSecureToken: true,
          }),
        }
      );
      if (res.ok) verifiedCurrent = true;
    }
  }

  if (!verifiedCurrent) {
    return {
      success: false,
      message: "আপনার দেওয়া বর্তমান পাসওয়ার্ডটি সঠিক নয়।",
    };
  }

  const usernameCheck = await validateUniqueUsername(
    db,
    payload.new_username,
    session.userId
  );
  if (!usernameCheck.ok) {
    return { success: false, message: usernameCheck.message };
  }

  const wantsPasswordChange = payload.new_password.length > 0;
  if (wantsPasswordChange) {
    if (payload.new_password.length < 6) {
      return {
        success: false,
        message: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
      };
    }
    if (payload.new_password !== payload.confirm_password) {
      return {
        success: false,
        message: "নতুন পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মেলেনি।",
      };
    }
  }

  const normalizedNewEmail =
    payload.new_email !== undefined
      ? payload.new_email.trim().toLowerCase()
      : (userData.email ?? "").trim().toLowerCase();

  if (payload.new_email !== undefined) {
    if (!normalizedNewEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedNewEmail)) {
      return {
        success: false,
        message: "সঠিক রিকভারি ইমেইল ঠিকানা দিন।",
      };
    }
    if (normalizedNewEmail !== (userData.email ?? "").trim().toLowerCase()) {
      const emailSnap = await db
        .collection("admin_profiles")
        .where("email", "==", normalizedNewEmail)
        .limit(5)
        .get();
      const taken = emailSnap.docs.some((d) => d.id !== session.userId);
      if (taken) {
        return {
          success: false,
          message: "এই ইমেইলটি ইতিমধ্যেই অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে।",
        };
      }
    }
  }

  const emailChanged =
    payload.new_email !== undefined &&
    normalizedNewEmail !== (userData.email ?? "").trim().toLowerCase();

  const usernameChanged = usernameCheck.username !== (userData.username ?? "");
  if (!usernameChanged && !wantsPasswordChange && !emailChanged) {
    return {
      success: false,
      message: "পরিবর্তনের জন্য নতুন ইউজারনেম, ইমেইল অথবা নতুন পাসওয়ার্ড দিন।",
    };
  }

  const nextSessionVersion = Number(userData.session_version ?? 1) + 1;
  const updates: Record<string, unknown> = {
    username: usernameCheck.username,
    ...(emailChanged
      ? { email: normalizedNewEmail, email_verified: false, email_verified_at: null }
      : {}),
    session_version: nextSessionVersion,
    last_active_at: Date.now(),
    updated_at: new Date().toISOString(),
  };

  if (wantsPasswordChange) {
    updates.password_hash = hashPassword(payload.new_password);
    const enc = encryptAdminPassword(payload.new_password);
    if (enc) updates.password_encrypted = enc;
  } else if (!userData.password_encrypted) {
    const enc = encryptAdminPassword(payload.current_password);
    if (enc) updates.password_encrypted = enc;
  }

  try {
    await userRef.update(updates);
    await refreshSessionCookie(session.userId, userData.role, nextSessionVersion);
    revalidatePath("/admin");
    revalidatePath("/admin/account");
    revalidatePath("/admin/users");
    revalidatePath("/admin/settings");
    return {
      success: true,
      message: "আপনার ইউজারনেম ও পাসওয়ার্ড নিরাপত্তার সাথে হালনাগাদ হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function createAdminUserAction(payload: {
  username: string;
  full_name: string;
  designation: string;
  email: string;
  password: string;
  role: AdminRole;
  photo_url?: string | null;
  is_active: boolean;
  permissions?: Partial<AdminPermissions>;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageUsers(session.profile)) {
    return {
      success: false,
      message: "নতুন ব্যবহারকারী ও ভূমিকা নির্ধারণের অনুমতি নেই।",
    };
  }
  if (payload.role === "super_admin") {
    return {
      success: false,
      message: "সিস্টেমে শুধুমাত্র একজন সুপার এডমিন থাকতে পারবেন। নতুন সুপার এডমিন তৈরি করা যাবে না।",
    };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const fullName = payload.full_name.trim();
  const designation =
    payload.designation.trim() || getRoleLabelBn(payload.role);
  const email = payload.email.trim().toLowerCase();
  const password = payload.password;

  const usernameCheck = await validateUniqueUsername(db, payload.username);
  if (!usernameCheck.ok) {
    return { success: false, message: usernameCheck.message };
  }
  const username = usernameCheck.username;

  if (!fullName) {
    return { success: false, message: "ব্যবহারকারীর পূর্ণ নাম লিখুন।" };
  }
  if (password.length < 6) {
    return {
      success: false,
      message: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    };
  }

  try {
    if (email) {
      const existingByEmail = await db
        .collection("admin_profiles")
        .where("email", "==", email)
        .limit(1)
        .get();
      if (!existingByEmail.empty) {
        return {
          success: false,
          message: "এই ইমেইলটি ইতিমধ্যেই ব্যবহৃত হচ্ছে।",
        };
      }
    }

    const now = new Date().toISOString();
    const resolvedPermissions = resolveUserPermissions(
      payload.role,
      payload.permissions
    );
    await db.collection("admin_profiles").add({
      username,
      full_name: fullName,
      designation,
      email: email || "",
      email_verified: false,
      email_verified_at: null,
      role: payload.role,
      photo_url: payload.photo_url?.trim() || null,
      permissions: resolvedPermissions,
      password_hash: hashPassword(password),
      password_encrypted: encryptAdminPassword(password),
      session_version: 1,
      is_active: payload.is_active,
      created_at: now,
      updated_at: now,
    });

    revalidatePath("/admin/users");
    revalidatePath("/admin/settings");
    return {
      success: true,
      message: `${fullName} (${designation}) ব্যবহারকারী সফলভাবে তৈরি হয়েছে।`,
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function updateAdminUserAction(payload: {
  id: string;
  role: AdminRole;
  is_active: boolean;
  username?: string;
  full_name?: string;
  designation?: string;
  email?: string;
  photo_url?: string | null;
  new_password?: string;
  permissions?: Partial<AdminPermissions>;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageUsers(session.profile)) {
    return {
      success: false,
      message: "ব্যবহারকারী ও ভূমিকা পরিবর্তনের অনুমতি নেই।",
    };
  }

  if (payload.id === session.userId) {
    if (!payload.is_active || payload.role !== session.profile.role) {
      return {
        success: false,
        message: "নিরাপত্তার জন্য আপনি নিজের অ্যাকাউন্ট নিষ্ক্রিয় বা রোল পরিবর্তন করতে পারবেন না।",
      };
    }
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const targetRef = db.collection("admin_profiles").doc(payload.id);
  const targetSnap = await targetRef.get();
  if (!targetSnap.exists) {
    return { success: false, message: "ব্যবহারকারী খুঁজে পাওয়া যায়নি।" };
  }
  const existingData = targetSnap.data() as {
    username?: string | null;
    email?: string;
    role: AdminRole;
    permissions?: Partial<Record<string, unknown>>;
    session_version?: number;
  };

  if (existingData.role !== "super_admin" && payload.role === "super_admin") {
    return {
      success: false,
      message: "সিস্টেমে শুধুমাত্র একজন সুপার এডমিন থাকতে পারবেন।",
    };
  }
  if (existingData.role === "super_admin" && payload.role !== "super_admin") {
    return {
      success: false,
      message: "একমাত্র সুপার এডমিন অ্যাকাউন্টের রোল পরিবর্তন করা যাবে না।",
    };
  }
  if (session.profile.role !== "super_admin" && existingData.role === "super_admin") {
    return {
      success: false,
      message: "শুধুমাত্র সুপার এডমিন নিজের অ্যাকাউন্ট পরিবর্তন করতে পারবেন।",
    };
  }

  const roleChanged = existingData.role !== payload.role;
  const resolvedPermissions = payload.permissions
    ? resolveUserPermissions(payload.role, payload.permissions)
    : roleChanged
      ? resolveUserPermissions(payload.role, null)
      : resolveUserPermissions(payload.role, existingData.permissions);

  let nextSessionVersion = Number(existingData.session_version ?? 1);
  let mustInvalidateSession = !payload.is_active;

  const updates: Record<string, unknown> = {
    role: payload.role,
    is_active: payload.is_active,
    permissions: resolvedPermissions,
    updated_at: new Date().toISOString(),
  };

  if (payload.username !== undefined) {
    const trimmedInput = payload.username.trim();
    if (trimmedInput !== (existingData.username ?? "")) {
      if (session.profile.role !== "super_admin") {
        return {
          success: false,
          message: "শুধুমাত্র সুপার এডমিন অন্য ব্যবহারকারীর ইউজারনেম ফোর্স পরিবর্তন করতে পারেন।",
        };
      }
      const usernameCheck = await validateUniqueUsername(
        db,
        trimmedInput,
        payload.id
      );
      if (!usernameCheck.ok) {
        return { success: false, message: usernameCheck.message };
      }
      updates.username = usernameCheck.username;
      mustInvalidateSession = true;
    }
  }

  if (payload.full_name !== undefined && payload.full_name.trim()) {
    updates.full_name = payload.full_name.trim();
  }
  if (payload.designation !== undefined && payload.designation.trim()) {
    updates.designation = payload.designation.trim();
  }
  if (payload.email !== undefined) {
    const cleanEmail = payload.email.trim().toLowerCase();
    const prevEmail = (existingData.email ?? "").trim().toLowerCase();
    if (cleanEmail !== prevEmail) {
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return {
          success: false,
          message: "সঠিক রিকভারি ইমেইল ঠিকানা লিখুন।",
        };
      }
      if (cleanEmail) {
        const dupEmailSnap = await db
          .collection("admin_profiles")
          .where("email", "==", cleanEmail)
          .limit(5)
          .get();
        if (dupEmailSnap.docs.some((d) => d.id !== payload.id)) {
          return {
            success: false,
            message: "এই ইমেইলটি ইতিমধ্যেই অন্য ব্যবহারকারীর জন্য ব্যবহৃত হচ্ছে।",
          };
        }
      }
      updates.email = cleanEmail;
      updates.email_verified = false;
      updates.email_verified_at = null;
    }
  }
  if (payload.photo_url !== undefined) {
    updates.photo_url = payload.photo_url?.trim() || null;
  }
  if (payload.new_password && payload.new_password.length > 0) {
    if (payload.new_password.length < 6) {
      return {
        success: false,
        message: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
      };
    }
    updates.password_hash = hashPassword(payload.new_password);
    const enc = encryptAdminPassword(payload.new_password);
    if (enc) updates.password_encrypted = enc;
    mustInvalidateSession = true;
  }

  if (mustInvalidateSession) {
    nextSessionVersion += 1;
    updates.session_version = nextSessionVersion;
    if (payload.id !== session.userId) {
      updates.last_active_at = 0;
    }
  }

  try {
    await targetRef.update(updates);
    if (payload.id === session.userId && mustInvalidateSession) {
      await refreshSessionCookie(session.userId, payload.role, nextSessionVersion);
    }
    revalidatePublicSite();
    revalidatePath("/admin/users");
    revalidatePath("/admin/account");
    revalidatePath("/admin/settings");
    revalidatePath("/admin");
    return { success: true, message: "ব্যবহারকারীর তথ্য ও ভূমিকা হালনাগাদ হয়েছে।" };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function deleteAdminUserAction(id: string): Promise<ActionResult> {
  void id;
  await requireAdmin();
  return {
    success: false,
    message:
      "ব্যবহারকারী মুছে ফেলা যাবে না। শুধুমাত্র সক্রিয় (Enable) বা নিষ্ক্রিয় (Disable) করা যাবে।",
  };
}

export async function revokeAllOwnSessionsAction(): Promise<void> {
  const session = await requireAdmin();
  const db = getAdminFirestore();
  if (db) {
    const nextSv = Number(session.profile.session_version ?? 1) + 1;
    await db
      .collection("admin_profiles")
      .doc(session.userId)
      .update({
        session_version: nextSv,
        last_active_at: 0,
        updated_at: new Date().toISOString(),
      })
      .catch(() => {});

    const hdrs = await headers();
    const fwd =
      hdrs.get("cf-connecting-ip") ||
      hdrs.get("x-forwarded-for")?.split(",")[0] ||
      "unknown";
    await logAuthSecurityEvent(db, {
      type: "sessions_revoked",
      identifier_hint: session.profile.username || session.profile.email,
      ip_masked: maskIp(fwd),
    });
  }
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  cookieStore.delete(ADMIN_PRESENCE_COOKIE);
  redirect("/admin/login?reason=session_expired");
}

export async function saveEmailTransportConfigAction(payload: {
  provider: EmailProviderKind;
  from_email: string;
  smtp_host?: string;
  smtp_port?: number;
  smtp_user?: string;
  smtp_pass?: string;
  resend_api_key?: string;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.profile)) {
    return {
      success: false,
      message: "শুধুমাত্র সুপার এডমিন ইমেইল ডেলিভারি সেটআপ পরিবর্তন করতে পারবেন।",
    };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const docRef = db
    .collection(EMAIL_CONFIG_COLLECTION)
    .doc(EMAIL_CONFIG_DOC_ID);
  const existingSnap = await docRef.get();
  const existing = existingSnap.exists ? existingSnap.data() : undefined;

  const updates: Record<string, unknown> = {
    provider: payload.provider,
    from_email: payload.from_email.trim(),
    updated_at: new Date().toISOString(),
    updated_by: session.userId,
  };

  if (payload.provider === "smtp") {
    const smtpUser = (payload.smtp_user ?? "").trim();
    if (!smtpUser) {
      return { success: false, message: "SMTP / Gmail ইউজার ইমেইল লিখুন।" };
    }
    updates.smtp_host = (payload.smtp_host ?? "smtp.gmail.com").trim() || "smtp.gmail.com";
    updates.smtp_port = Number(payload.smtp_port || 465);
    updates.smtp_user = smtpUser;

    const rawPass = (payload.smtp_pass ?? "").trim();
    if (rawPass) {
      const enc = encryptSensitiveText(rawPass, EMAIL_VAULT_DOMAIN);
      if (!enc) {
        return { success: false, message: "এনক্রিপশন কী কনফিগার করা নেই।" };
      }
      updates.smtp_pass_encrypted = enc;
    } else if (!existing?.smtp_pass_encrypted) {
      return {
        success: false,
        message: "SMTP পাসওয়ার্ড / Gmail App Password প্রদান করুন।",
      };
    }
  } else {
    const rawKey = (payload.resend_api_key ?? "").trim();
    if (rawKey) {
      const enc = encryptSensitiveText(rawKey, EMAIL_VAULT_DOMAIN);
      if (!enc) {
        return { success: false, message: "এনক্রিপশন কী কনফিগার করা নেই।" };
      }
      updates.resend_api_key_encrypted = enc;
    } else if (!existing?.resend_api_key_encrypted) {
      return { success: false, message: "Resend API Key প্রদান করুন।" };
    }
  }

  try {
    await docRef.set(updates, { merge: true });
    revalidatePath("/admin/account");
    revalidatePath("/admin/login");
    return {
      success: true,
      message: "এনক্রিপ্টেড ইমেইল ডেলিভারি কনফিগারেশন সফলভাবে সংরক্ষিত হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}

export async function sendTestResetEmailAction(
  recipientEmail: string
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.profile)) {
    return {
      success: false,
      message: "শুধুমাত্র সুপার এডমিন টেস্ট ইমেইল পাঠাতে পারবেন।",
    };
  }
  const cleanTo = recipientEmail.trim().toLowerCase();
  if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
    return { success: false, message: "সঠিক টেস্ট ইমেইল ঠিকানা লিখুন।" };
  }

  const db = getAdminFirestore();
  const res = await sendSecurityEmail(db, {
    to: cleanTo,
    subject: "এনসিপি বাকলিয়া — ইমেইল রিসেট সিস্টেম টেস্ট সফল / Test Email Verified",
    text: `অভিনন্দন ${session.profile.full_name}! আপনার এনসিপি বাকলিয়া এডমিন প্যানেলের পাসওয়ার্ড রিসেট ইমেইল সার্ভিস সফলভাবে কাজ করছে।`,
    html: `<div style="font-family:sans-serif;padding:20px;border:1px solid #DBE7E1;border-radius:12px;">
      <h2 style="color:#006A4E;margin-top:0;">ইমেইল সিস্টেম সফলভাবে যাচাই হয়েছে</h2>
      <p>প্রিয় <strong>${session.profile.full_name}</strong>, আপনার এডমিন পাসওয়ার্ড রিসেট ও নিরাপত্তা সতর্কবার্তা ইমেইল ডেলিভারি সচল রয়েছে।</p>
    </div>`,
  });

  return res.ok
    ? {
        success: true,
        message: `${cleanTo} ঠিকানায় টেস্ট ইমেইল সফলভাবে পাঠানো হয়েছে (${res.provider})।`,
      }
    : {
        success: false,
        message: `টেস্ট ইমেইল পাঠানো যায়নি: ${res.error}`,
      };
}

export async function initializeDefaultOrgDataAction(): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!isSuperAdmin(session.profile)) {
    return {
      success: false,
      message: "শুধুমাত্র সুপার এডমিন প্রাথমিক সাংগঠনিক তথ্য রিসেট/সেট করতে পারবেন।",
    };
  }

  const db = getAdminFirestore();
  if (!db) return { success: false, message: "Firebase সংযুক্ত নয়।" };

  const now = new Date().toISOString();

  try {
    const siteRef = db.collection("site_settings").doc("main");
    const siteSnap = await siteRef.get();
    if (!siteSnap.exists) {
      await siteRef.set({
        organization_name_bn: "জাতীয় নাগরিক পার্টি (এনসিপি)",
        organization_name_en: "National Citizen Party (NCP)",
        committee_name_bn: "বাকলিয়া থানা কমিটি",
        committee_name_en: "Bakalia Thana Committee",
        location_bn: "চট্টগ্রাম মহানগর, বাংলাদেশ",
        location_en: "Chattogram Metropolitan, Bangladesh",
        email: "ncpbakalia@gmail.com",
        website: DEFAULT_SITE_HOST,
        phone: null,
        office_address_bn:
          "বাকলিয়া থানা সাংগঠনিক কার্যালয়, চাক্তাই-বাকলিয়া রোড, চট্টগ্রাম মহানগর",
        office_hours_bn: "শনিবার – বৃহস্পতিবার, বিকাল ৪:০০ টা – রাত ৯:০০ টা",
        facebook_url: null,
        youtube_url: null,
        twitter_url: null,
        instagram_url: null,
        about_title_bn: "জাতীয় নাগরিক পার্টি (এনসিপি) সম্পর্কে",
        about_subtitle_bn:
          "নাগরিক মর্যাদা, ন্যায়বিচার ও জবাবদিহিমূলক গণতন্ত্র প্রতিষ্ঠার প্রত্যয়",
        about_content_bn:
          "জাতীয় নাগরিক পার্টি (এনসিপি) বাংলাদেশের জনগণের আকাঙ্ক্ষা, সাম্য, মানবিক মর্যাদা ও সামাজিক ন্যায়বিচার প্রতিষ্ঠার লক্ষ্যে গঠিত একটি জনমুখী রাজনৈতিক সংগঠন। চট্টগ্রাম মহানগরের অন্যতম গুরুত্বপূর্ণ এলাকা বাকলিয়া থানার প্রতিটি ওয়ার্ড, মহল্লা ও নাগরিক সমাজের প্রতিনিধিত্ব নিয়ে এনসিপি বাকলিয়া থানা কমিটি তৃণমূল পর্যায়ে গণতান্ত্রিক চর্চা ও জনকল্যাণমূলক রাজনীতি এগিয়ে নিতে কাজ করে যাচ্ছে।",
        mission_bn:
          "বাকলিয়া থানার প্রতিটি নাগরিকের মৌলিক অধিকার, নিরাপদ বসবাস, জবাবদিহিমূলক স্থানীয় প্রশাসন এবং তরুণ প্রজন্মের সৃজনশীল নেতৃত্ব বিকাশে কার্যকর ভূমিকা রাখা।",
        vision_bn:
          "দুর্নীতিমুক্ত, বৈষম্যহীন, গণতান্ত্রিক ও সমৃদ্ধ বাংলাদেশ গঠনে বাকলিয়া থানাকে একটি আদর্শ নাগরিক ও সাংগঠনিক ইউনিট হিসেবে গড়ে তোলা।",
        core_values: [
          {
            title: "সাম্য ও মানবিক মর্যাদা",
            description:
              "দল-মত-শ্রেণি নির্বিশেষে প্রতিটি নাগরিকের সমান সম্মান ও অধিকার নিশ্চিত করা।",
          },
          {
            title: "জবাবদিহিমূলক নেতৃত্ব",
            description:
              "সাংগঠনিক সকল স্তরে স্বচ্ছতা, শৃঙ্খলা এবং জনগণের নিকট দায়বদ্ধতা বজায় রাখা।",
          },
          {
            title: "সামাজিক ন্যায়বিচার",
            description:
              "বাকলিয়ার স্থানীয় জনস্বার্থ, শিক্ষা, স্বাস্থ্য ও নাগরিক সেবার উন্নয়নে সোচ্চার থাকা।",
          },
          {
            title: "তারুণ্য ও জনসম্পৃক্ততা",
            description:
              "ছাত্র, যুব, শ্রমজীবী ও পেশাজীবীদের সমন্বয়ে সক্রিয় গণভিত্তি গড়ে তোলা।",
          },
        ],
        committee_intro_title_bn: "বাকলিয়া থানা সাংগঠনিক কাঠামো ও পরিচিতি",
        committee_intro_content_bn:
          "চট্টগ্রাম মহানগরীর বাকলিয়া থানার আওতাধীন সকল ওয়ার্ড ও সাংগঠনিক ইউনিটের সমন্বয়ে বাকলিয়া থানা কমিটি পরিচালিত হয়।",
        committee_units: [
          {
            name: "১৭নং পশ্চিম বাকলিয়া ওয়ার্ড ইউনিট",
            focus: "নাগরিক অধিকার, জলাবদ্ধতা নিরসন ও জনসংযোগ কার্যক্রম",
            status: "সক্রিয় ইউনিট",
          },
          {
            name: "১৮নং পূর্ব বাকলিয়া ওয়ার্ড ইউনিট",
            focus: "সাংগঠনিক বিস্তার, যুব নেতৃত্ব উন্নয়ন ও গণসচেতনতা",
            status: "সক্রিয় ইউনিট",
          },
          {
            name: "১৯নং দক্ষিণ বাকলিয়া ওয়ার্ড ইউনিট",
            focus: "শ্রমজীবী ও ব্যবসায়ীদের ন্যায্য অধিকার এবং সামাজিক সহায়তা",
            status: "সক্রিয় ইউনিট",
          },
        ],
        updated_at: now,
        updated_by: session.userId,
      });
    }

    const heroRef = db.collection("hero_settings").doc("main");
    const heroSnap = await heroRef.get();
    if (!heroSnap.exists) {
      await heroRef.set({
        badge_text: "জাতীয় নাগরিক পার্টি (এনসিপি) • চট্টগ্রাম মহানগর",
        title: "নাগরিক মর্যাদা ও ন্যায়ভিত্তিক নতুন বাংলাদেশ গড়ার অঙ্গীকার",
        subtitle: "বাকলিয়া থানা কমিটি — চট্টগ্রাম মহানগর",
        description:
          "জনগণের ভোটাধিকার, স্বচ্ছ স্থানীয় নেতৃত্ব এবং বাকলিয়ার প্রতিটি ওয়ার্ডে নাগরিক অধিকার প্রতিষ্ঠায় ঐক্যবদ্ধ সাংগঠনিক প্রয়াস।",
        background_image_url: "/images/ncp-hero-bg.jpg",
        overlay_opacity: 0.78,
        cta_about_label: "আমাদের সম্পর্কে",
        cta_news_label: "সর্বশেষ সংবাদ",
        cta_contact_label: "যোগাযোগ করুন",
        is_active: true,
        created_at: now,
        updated_at: now,
        updated_by: session.userId,
      });
    }

    revalidatePublicSite();
    revalidatePath("/admin/settings");
    revalidatePath("/admin/hero");
    return {
      success: true,
      message: "প্রাথমিক সাংগঠনিক তথ্য ও হিরো ব্যানার Firestore-এ সংরক্ষিত হয়েছে।",
    };
  } catch (err) {
    return { success: false, message: errMsg(err) };
  }
}
