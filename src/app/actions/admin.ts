"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  canManageMembers,
  canManageSiteConfig,
  canManageUsers,
  requireAdmin,
} from "@/lib/data/admin-auth";
import { createSlug } from "@/lib/utils/bengali";
import type {
  AdminRole,
  ContactMessageStatus,
  NewsCategory,
  NoticePriority,
  ProgramStatus,
} from "@/types/database";

export interface ActionResult {
  success: boolean;
  message: string;
}

export async function signOutAdminAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/admin/login");
}

function revalidatePublicSite() {
  revalidatePath("/");
  revalidatePath("/about");
  revalidatePath("/committee");
  revalidatePath("/leaders");
  revalidatePath("/news");
  revalidatePath("/programs");
  revalidatePath("/notices");
  revalidatePath("/gallery");
  revalidatePath("/contact");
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
  overlay_opacity: number;
  cta_about_label: string;
  cta_news_label: string;
  cta_contact_label: string;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageSiteConfig(session.profile.role)) {
    return { success: false, message: "এই পরিবর্তনের জন্য এডমিন অনুমতি প্রয়োজন।" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const title = payload.title.trim();
  if (!title) {
    return { success: false, message: "হিরো ব্যানারের মূল শিরোনাম আবশ্যক।" };
  }

  const record = {
    badge_text: payload.badge_text.trim() || null,
    title,
    subtitle: payload.subtitle.trim() || null,
    description: payload.description.trim() || null,
    background_image_url: payload.background_image_url.trim() || null,
    overlay_opacity: Math.min(0.95, Math.max(0.2, Number(payload.overlay_opacity) || 0.78)),
    cta_about_label: payload.cta_about_label.trim() || "আমাদের সম্পর্কে",
    cta_news_label: payload.cta_news_label.trim() || "সর্বশেষ সংবাদ",
    cta_contact_label: payload.cta_contact_label.trim() || "যোগাযোগ করুন",
    is_active: true,
    updated_by: session.userId,
  };

  const { error } = payload.id
    ? await supabase.from("hero_settings").update(record).eq("id", payload.id)
    : await supabase.from("hero_settings").insert(record);

  if (error) {
    return { success: false, message: `সংরক্ষণ ব্যর্থ হয়েছে: ${error.message}` };
  }

  revalidatePath("/");
  revalidatePath("/admin/hero");
  return { success: true, message: "হিরো ব্যানার সফলভাবে সংরক্ষণ করা হয়েছে।" };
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
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const text = payload.text.trim();
  if (!text) {
    return { success: false, message: "ঘোষণার টেক্সট লিখুন।" };
  }

  const record = {
    text,
    tag: payload.tag.trim() || "ঘোষণা",
    link_url: payload.link_url.trim() || null,
    is_active: payload.is_active,
    display_order: Number(payload.display_order) || 0,
  };

  const { error } = payload.id
    ? await supabase.from("ticker_messages").update(record).eq("id", payload.id)
    : await supabase.from("ticker_messages").insert(record);

  if (error) {
    return { success: false, message: `ত্রুটি: ${error.message}` };
  }

  revalidatePublicSite();
  revalidatePath("/admin/ticker");
  return { success: true, message: "টিকার ঘোষণা সংরক্ষিত হয়েছে।" };
}

export async function toggleTickerAction(
  id: string,
  is_active: boolean
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase
    .from("ticker_messages")
    .update({ is_active })
    .eq("id", id);

  if (error) return { success: false, message: error.message };
  revalidatePublicSite();
  revalidatePath("/admin/ticker");
  return { success: true, message: "টিকার স্ট্যাটাস আপডেট হয়েছে।" };
}

export async function deleteTickerAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase.from("ticker_messages").delete().eq("id", id);
  if (error) return { success: false, message: error.message };

  revalidatePublicSite();
  revalidatePath("/admin/ticker");
  return { success: true, message: "টিকার বার্তা মুছে ফেলা হয়েছে।" };
}

/* ============================================================================
 * 3. NEWS & UPDATES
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
}): Promise<ActionResult> {
  const session = await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const title = payload.title.trim();
  const excerpt = payload.excerpt.trim();
  const content = payload.content.trim();
  if (!title || !excerpt || !content) {
    return {
      success: false,
      message: "শিরোনাম, সংক্ষিপ্ত বিবরণ এবং মূল সংবাদ অবশ্যই পূরণ করতে হবে।",
    };
  }

  const slug =
    payload.slug && payload.slug.trim()
      ? payload.slug.trim()
      : createSlug(title);

  const record = {
    title,
    slug,
    excerpt,
    content,
    category: payload.category,
    thumbnail_url: payload.thumbnail_url.trim() || null,
    is_featured: payload.is_featured,
    is_published: payload.is_published,
    published_at: payload.is_published ? new Date().toISOString() : null,
    author_name: payload.author_name.trim() || session.profile.full_name,
    author_id: session.userId,
  };

  const { error } = payload.id
    ? await supabase
        .from("news_articles")
        .update({
          title: record.title,
          excerpt: record.excerpt,
          content: record.content,
          category: record.category,
          thumbnail_url: record.thumbnail_url,
          is_featured: record.is_featured,
          is_published: record.is_published,
          author_name: record.author_name,
          ...(payload.is_published
            ? { published_at: new Date().toISOString() }
            : {}),
        })
        .eq("id", payload.id)
    : await supabase.from("news_articles").insert(record);

  if (error) {
    return { success: false, message: `সংবাদ সংরক্ষণ ব্যর্থ: ${error.message}` };
  }

  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath(`/news/${encodeURIComponent(slug)}`);
  revalidatePath("/admin/news");
  revalidatePath("/admin");
  return { success: true, message: "সংবাদটি সফলভাবে সংরক্ষণ করা হয়েছে।" };
}

export async function toggleNewsPublishAction(
  id: string,
  is_published: boolean
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase
    .from("news_articles")
    .update({
      is_published,
      published_at: is_published ? new Date().toISOString() : null,
    })
    .eq("id", id);

  if (error) return { success: false, message: error.message };
  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath("/admin/news");
  revalidatePath("/admin");
  return {
    success: true,
    message: is_published
      ? "সংবাদটি প্রকাশ করা হয়েছে।"
      : "সংবাদটি খসড়া হিসেবে সংরক্ষিত হয়েছে।",
  };
}

export async function deleteNewsAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase.from("news_articles").delete().eq("id", id);
  if (error) return { success: false, message: error.message };

  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath("/admin/news");
  revalidatePath("/admin");
  return { success: true, message: "সংবাদটি মুছে ফেলা হয়েছে।" };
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
  if (!canManageMembers(session.profile.role)) {
    return { success: false, message: "কমিটি সদস্য ব্যবস্থাপনার অনুমতি নেই।" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  if (!payload.full_name.trim() || !payload.designation.trim()) {
    return { success: false, message: "সদস্যের নাম ও পদবি আবশ্যক।" };
  }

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
  };

  const { error } = payload.id
    ? await supabase
        .from("committee_members")
        .update(record)
        .eq("id", payload.id)
    : await supabase.from("committee_members").insert(record);

  if (error) return { success: false, message: error.message };

  revalidatePath("/");
  revalidatePath("/committee");
  revalidatePath("/leaders");
  revalidatePath("/admin/members");
  revalidatePath("/admin");
  return { success: true, message: "কমিটি সদস্যের তথ্য সংরক্ষিত হয়েছে।" };
}

export async function reorderMemberOrderAction(
  orderedIds: string[]
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageMembers(session.profile.role)) {
    return { success: false, message: "অনুমতি নেই।" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  await Promise.all(
    orderedIds.map((id, idx) =>
      supabase
        .from("committee_members")
        .update({ display_order: idx + 1 })
        .eq("id", id)
    )
  );

  revalidatePath("/");
  revalidatePath("/committee");
  revalidatePath("/leaders");
  revalidatePath("/admin/members");
  return { success: true, message: "সদস্যদের ক্রম আপডেট করা হয়েছে।" };
}

export async function deleteMemberAction(id: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageMembers(session.profile.role)) {
    return { success: false, message: "অনুমতি নেই।" };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase
    .from("committee_members")
    .delete()
    .eq("id", id);
  if (error) return { success: false, message: error.message };

  revalidatePath("/");
  revalidatePath("/committee");
  revalidatePath("/leaders");
  revalidatePath("/admin/members");
  revalidatePath("/admin");
  return { success: true, message: "কমিটি সদস্য অপসারণ করা হয়েছে।" };
}

/* ============================================================================
 * 5. NOTICES & PROGRAMS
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
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  if (!payload.title.trim() || !payload.content.trim()) {
    return { success: false, message: "নোটিশের শিরোনাম ও বিবরণ লিখুন।" };
  }

  const record = {
    notice_number: payload.notice_number.trim() || null,
    title: payload.title.trim(),
    summary: payload.summary.trim() || null,
    content: payload.content.trim(),
    category: payload.category.trim() || "সাংগঠনিক নোটিশ",
    priority: payload.priority,
    attachment_url: payload.attachment_url.trim() || null,
    is_published: payload.is_published,
    published_at: new Date().toISOString(),
  };

  const { error } = payload.id
    ? await supabase.from("notices").update(record).eq("id", payload.id)
    : await supabase.from("notices").insert(record);

  if (error) return { success: false, message: error.message };

  revalidatePath("/");
  revalidatePath("/notices");
  revalidatePath("/admin/notices");
  revalidatePath("/admin");
  return { success: true, message: "নোটিশ সংরক্ষিত হয়েছে।" };
}

export async function deleteNoticeAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase.from("notices").delete().eq("id", id);
  if (error) return { success: false, message: error.message };

  revalidatePath("/");
  revalidatePath("/notices");
  revalidatePath("/admin/notices");
  return { success: true, message: "নোটিশ মুছে ফেলা হয়েছে।" };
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
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  if (!payload.title.trim() || !payload.venue.trim() || !payload.program_date) {
    return {
      success: false,
      message: "কর্মসূচির শিরোনাম, তারিখ ও স্থান অবশ্যই উল্লেখ করুন।",
    };
  }

  const record = {
    title: payload.title.trim(),
    description: payload.description.trim() || payload.title.trim(),
    program_date: new Date(payload.program_date).toISOString(),
    time_label: payload.time_label.trim() || null,
    venue: payload.venue.trim(),
    category: payload.category.trim() || "সাংগঠনিক কর্মসূচি",
    status: payload.status,
    image_url: payload.image_url.trim() || null,
    organizer: payload.organizer.trim() || "এনসিপি বাকলিয়া থানা কমিটি",
    is_published: payload.is_published,
  };

  const { error } = payload.id
    ? await supabase.from("programs").update(record).eq("id", payload.id)
    : await supabase.from("programs").insert(record);

  if (error) return { success: false, message: error.message };

  revalidatePath("/");
  revalidatePath("/programs");
  revalidatePath("/admin/notices");
  return { success: true, message: "কর্মসূচি সংরক্ষিত হয়েছে।" };
}

export async function deleteProgramAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase.from("programs").delete().eq("id", id);
  if (error) return { success: false, message: error.message };

  revalidatePath("/");
  revalidatePath("/programs");
  revalidatePath("/admin/notices");
  return { success: true, message: "কর্মসূচি মুছে ফেলা হয়েছে।" };
}

/* ============================================================================
 * 6. GALLERY
 * ========================================================================== */
export async function createGalleryImageAction(payload: {
  title: string;
  caption: string;
  category: string;
  image_url: string;
  event_date: string;
}): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  if (!payload.title.trim() || !payload.image_url.trim()) {
    return { success: false, message: "ছবির শিরোনাম ও ছবি আপলোড আবশ্যক।" };
  }

  const { error } = await supabase.from("gallery_images").insert({
    title: payload.title.trim(),
    caption: payload.caption.trim() || null,
    category: payload.category.trim() || "সাংগঠনিক কার্যক্রম",
    image_url: payload.image_url.trim(),
    event_date: payload.event_date || null,
    is_published: true,
  });

  if (error) return { success: false, message: error.message };

  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin/gallery");
  return { success: true, message: "গ্যালারিতে ছবি যুক্ত হয়েছে।" };
}

export async function toggleGalleryPublishAction(
  id: string,
  is_published: boolean
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase
    .from("gallery_images")
    .update({ is_published })
    .eq("id", id);

  if (error) return { success: false, message: error.message };
  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin/gallery");
  return { success: true, message: "গ্যালারি স্ট্যাটাস আপডেট হয়েছে।" };
}

export async function deleteGalleryImageAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase.from("gallery_images").delete().eq("id", id);
  if (error) return { success: false, message: error.message };

  revalidatePath("/");
  revalidatePath("/gallery");
  revalidatePath("/admin/gallery");
  return { success: true, message: "ছবি মুছে ফেলা হয়েছে।" };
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
  if (!canManageSiteConfig(session.profile.role)) {
    return { success: false, message: "সেটিংস পরিবর্তনের অনুমতি নেই।" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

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

  const { error } = await supabase.from("site_settings").upsert({
    id: 1,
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
    email: payload.email.trim() || "ncpbak@gmail.com",
    website: payload.website.trim() || "ncp-bakalia.com",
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
    updated_by: session.userId,
  });

  if (error) return { success: false, message: error.message };

  revalidatePublicSite();
  revalidatePath("/admin/settings");
  return { success: true, message: "ওয়েবসাইট সেটিংস সফলভাবে সংরক্ষিত হয়েছে।" };
}

/* ============================================================================
 * 8. CONTACT MESSAGES & ADMIN USERS
 * ========================================================================== */
export async function updateMessageStatusAction(
  id: string,
  status: ContactMessageStatus
): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase
    .from("contact_messages")
    .update({ status })
    .eq("id", id);

  if (error) return { success: false, message: error.message };
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  return { success: true, message: "বার্তার স্ট্যাটাস হালনাগাদ হয়েছে।" };
}

export async function deleteContactMessageAction(
  id: string
): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageSiteConfig(session.profile.role)) {
    return { success: false, message: "বার্তা মুছে ফেলার অনুমতি নেই।" };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase
    .from("contact_messages")
    .delete()
    .eq("id", id);
  if (error) return { success: false, message: error.message };

  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  return { success: true, message: "বার্তাটি মুছে ফেলা হয়েছে।" };
}

export async function updateAdminUserAction(payload: {
  id: string;
  role: AdminRole;
  is_active: boolean;
}): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!canManageUsers(session.profile.role)) {
    return { success: false, message: "শুধুমাত্র সুপার এডমিন ভূমিকা পরিবর্তন করতে পারেন।" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { success: false, message: "Supabase সংযুক্ত নয়।" };

  const { error } = await supabase
    .from("admin_profiles")
    .update({
      role: payload.role,
      is_active: payload.is_active,
    })
    .eq("id", payload.id);

  if (error) return { success: false, message: error.message };
  revalidatePath("/admin/settings");
  return { success: true, message: "এডমিন ব্যবহারকারীর ভূমিকা আপডেট হয়েছে।" };
}
