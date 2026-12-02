import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminAuth, getAdminFirestore } from "@/lib/firebase/admin";
import {
  ADMIN_SESSION_COOKIE,
  getFirebaseAdminConfig,
  getFirebaseClientConfig,
} from "@/lib/firebase/config";
import type { AdminProfile, AdminRole } from "@/types/database";

export interface AdminSession {
  userId: string;
  email: string;
  profile: AdminProfile;
}

export async function getAdminSession(): Promise<{
  session: AdminSession | null;
  isConfigured: boolean;
  reason: "ok" | "unconfigured" | "unauthenticated" | "not_admin" | "inactive";
}> {
  const isConfigured =
    getFirebaseAdminConfig().isConfigured &&
    getFirebaseClientConfig().isConfigured;

  if (!isConfigured) {
    return { session: null, isConfigured: false, reason: "unconfigured" };
  }

  const adminAuth = getAdminAuth();
  const db = getAdminFirestore();
  if (!adminAuth || !db) {
    return { session: null, isConfigured: false, reason: "unconfigured" };
  }

  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!sessionCookie) {
    return { session: null, isConfigured: true, reason: "unauthenticated" };
  }

  try {
    const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);
    const snap = await db.collection("admin_profiles").doc(decoded.uid).get();

    if (!snap.exists) {
      return { session: null, isConfigured: true, reason: "not_admin" };
    }

    const data = snap.data() as Omit<AdminProfile, "id">;
    const profile: AdminProfile = {
      id: snap.id,
      ...data,
    };

    if (!profile.is_active) {
      return { session: null, isConfigured: true, reason: "inactive" };
    }

    return {
      session: {
        userId: decoded.uid,
        email: decoded.email ?? profile.email,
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

export function canManageSiteConfig(role: AdminRole): boolean {
  return role === "super_admin" || role === "admin";
}

export function canManageMembers(role: AdminRole): boolean {
  return role === "super_admin" || role === "admin";
}

export function canManageUsers(role: AdminRole): boolean {
  return role === "super_admin";
}
