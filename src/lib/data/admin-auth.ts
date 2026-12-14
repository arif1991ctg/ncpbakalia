import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminAuth, getAdminFirestore } from "@/lib/firebase/admin";
import {
  ADMIN_SESSION_COOKIE,
  getFirebaseAdminConfig,
} from "@/lib/firebase/config";
import { verifySignedSessionToken } from "@/lib/auth/session";
import type { AdminProfile, AdminRole } from "@/types/database";

export interface AdminSession {
  userId: string;
  email: string;
  profile: AdminProfile;
}

export const ROLE_LABELS_BN: Record<AdminRole, string> = {
  super_admin: "সুপার এডমিন",
  admin: "এডমিন",
  office_secretary: "দপ্তর সম্পাদক",
  press_secretary: "প্রচার ও প্রকাশনা সম্পাদক",
  editor: "সম্পাদক",
};

export function getRoleLabelBn(role: AdminRole): string {
  return ROLE_LABELS_BN[role] ?? role;
}

export async function getAdminSession(): Promise<{
  session: AdminSession | null;
  isConfigured: boolean;
  reason: "ok" | "unconfigured" | "unauthenticated" | "not_admin" | "inactive";
}> {
  if (!getFirebaseAdminConfig().isConfigured) {
    return { session: null, isConfigured: false, reason: "unconfigured" };
  }

  const db = getAdminFirestore();
  if (!db) {
    return { session: null, isConfigured: false, reason: "unconfigured" };
  }

  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!sessionCookie) {
    return { session: null, isConfigured: true, reason: "unauthenticated" };
  }

  try {
    let uid: string | null = null;
    let tokenEmail: string | undefined;

    if (sessionCookie.startsWith("v1.")) {
      const verified = verifySignedSessionToken(sessionCookie);
      if (verified) {
        uid = verified.uid;
      }
    } else {
      const adminAuth = await getAdminAuth();
      if (adminAuth) {
        const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);
        uid = decoded.uid;
        tokenEmail = decoded.email;
      }
    }

    if (!uid) {
      return { session: null, isConfigured: true, reason: "unauthenticated" };
    }

    const snap = await db.collection("admin_profiles").doc(uid).get();
    if (!snap.exists) {
      return { session: null, isConfigured: true, reason: "not_admin" };
    }

    const raw = snap.data() as Omit<AdminProfile, "id"> & {
      password_hash?: string;
    };
    const profile: AdminProfile = {
      id: snap.id,
      username: raw.username ?? null,
      full_name: raw.full_name,
      email: raw.email,
      role: raw.role,
      designation: raw.designation ?? null,
      is_active: raw.is_active,
      created_at: raw.created_at,
      updated_at: raw.updated_at,
    };

    if (!profile.is_active) {
      return { session: null, isConfigured: true, reason: "inactive" };
    }

    return {
      session: {
        userId: snap.id,
        email: tokenEmail ?? profile.email,
        profile,
      },
      isConfigured: true,
      reason: "ok",
    };
  } catch {
    return { session: null, isConfigured: true, reason: "unauthenticated" };
  }
}

export async function requireAdmin(
  allowedRoles?: AdminRole[]
): Promise<AdminSession> {
  const result = await getAdminSession();
  if (!result.isConfigured || !result.session) {
    const reasonParam =
      result.reason === "not_admin" || result.reason === "inactive"
        ? `?reason=${result.reason}`
        : "";
    redirect(`/admin/login${reasonParam}`);
  }
  if (allowedRoles && !allowedRoles.includes(result.session.profile.role)) {
    redirect("/admin?error=forbidden");
  }
  return result.session;
}

export function canPublishDirectly(role: AdminRole): boolean {
  return role === "super_admin" || role === "admin";
}

export function canApproveContent(role: AdminRole): boolean {
  return role === "super_admin" || role === "admin";
}

export function canManageSiteConfig(role: AdminRole): boolean {
  return role === "super_admin" || role === "admin";
}

export function canManageMembers(role: AdminRole): boolean {
  return role === "super_admin" || role === "admin";
}

export function canManageUsers(role: AdminRole): boolean {
  return role === "super_admin";
}

export function canAccessNews(role: AdminRole): boolean {
  return (
    role === "super_admin" ||
    role === "admin" ||
    role === "press_secretary" ||
    role === "editor"
  );
}

export function canAccessNoticesPrograms(role: AdminRole): boolean {
  return (
    role === "super_admin" ||
    role === "admin" ||
    role === "office_secretary" ||
    role === "editor"
  );
}

export function canAccessGallery(role: AdminRole): boolean {
  return (
    role === "super_admin" ||
    role === "admin" ||
    role === "press_secretary" ||
    role === "editor"
  );
}

export function canAccessTicker(role: AdminRole): boolean {
  return (
    role === "super_admin" ||
    role === "admin" ||
    role === "office_secretary" ||
    role === "press_secretary" ||
    role === "editor"
  );
}

export function canAccessMessages(role: AdminRole): boolean {
  return (
    role === "super_admin" ||
    role === "admin" ||
    role === "office_secretary"
  );
}
