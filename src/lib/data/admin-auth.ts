import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminAuth, getAdminFirestore } from "@/lib/firebase/admin";
import {
  ADMIN_SESSION_COOKIE,
  getFirebaseAdminConfig,
} from "@/lib/firebase/config";
import {
  SESSION_IDLE_TIMEOUT_MS,
  verifySignedSessionToken,
} from "@/lib/auth/session";
import {
  hasPermission,
  isSuperAdminSubject,
  resolveUserPermissions,
  type AdminPermissionKey,
  type PermissionSubject,
} from "@/lib/auth/permissions";
import type { AdminProfile, AdminRole } from "@/types/database";

export interface AdminSession {
  userId: string;
  email: string;
  profile: AdminProfile;
  lastActiveAt: number;
  expiresAt: number;
}

export const ROLE_LABELS_BN: Record<AdminRole, string> = {
  super_admin: "সুপার এডমিন",
  treasurer: "কোষাধ্যক্ষ",
  admin: "এডমিন",
  office_secretary: "দপ্তর সম্পাদক",
  press_secretary: "প্রচার ও প্রকাশনা সম্পাদক",
  editor: "সম্পাদক",
};

export function getRoleLabelBn(role: AdminRole): string {
  return ROLE_LABELS_BN[role] ?? role;
}

export type SessionReason =
  | "ok"
  | "unconfigured"
  | "unauthenticated"
  | "not_admin"
  | "inactive"
  | "idle_timeout"
  | "session_expired";

export const getAdminSession = cache(async function getAdminSession(): Promise<{
  session: AdminSession | null;
  isConfigured: boolean;
  reason: SessionReason;
}> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;

  if (!getFirebaseAdminConfig().isConfigured) {
    return { session: null, isConfigured: false, reason: "unconfigured" };
  }

  if (!sessionCookie) {
    return { session: null, isConfigured: true, reason: "unauthenticated" };
  }

  const db = getAdminFirestore();
  if (!db) {
    return { session: null, isConfigured: false, reason: "unconfigured" };
  }

  try {
    let uid: string | null = null;
    let tokenEmail: string | undefined;
    let tokenSessionVersion: number | undefined;
    let tokenIssuedAt = 0;
    let tokenExpiresAt = 0;

    if (sessionCookie.startsWith("v2.")) {
      const verified = verifySignedSessionToken(sessionCookie);
      if (!verified) {
        return {
          session: null,
          isConfigured: true,
          reason: "session_expired",
        };
      }
      uid = verified.uid;
      tokenSessionVersion = verified.sv ?? 1;
      tokenIssuedAt = verified.iat;
      tokenExpiresAt = verified.exp;
    } else if (sessionCookie.startsWith("v1.")) {
      // Force expiration of legacy 5-day v1 session cookies
      return {
        session: null,
        isConfigured: true,
        reason: "session_expired",
      };
    } else {
      const adminAuth = await getAdminAuth();
      if (adminAuth) {
        const decoded = await adminAuth.verifySessionCookie(sessionCookie, true);
        uid = decoded.uid;
        tokenEmail = decoded.email;
        tokenIssuedAt = Number(decoded.auth_time ?? 0) * 1000;
        tokenExpiresAt = Number(decoded.exp ?? 0) * 1000;
      }
    }

    if (!uid) {
      return { session: null, isConfigured: true, reason: "unauthenticated" };
    }

    const snap = await db.collection("admin_profiles").doc(uid).get();
    if (!snap.exists) {
      return { session: null, isConfigured: true, reason: "not_admin" };
    }

    const raw = snap.data() as Omit<AdminProfile, "id" | "permissions"> & {
      password_hash?: string;
      email_verified?: boolean;
      email_verified_at?: string | null;
      permissions?: Partial<Record<string, unknown>>;
      session_version?: number;
      last_active_at?: number;
    };

    const dbSessionVersion = Number(raw.session_version ?? 1);
    if (
      tokenSessionVersion !== undefined &&
      tokenSessionVersion !== dbSessionVersion
    ) {
      return { session: null, isConfigured: true, reason: "session_expired" };
    }

    const now = Date.now();
    const dbLastActive =
      typeof raw.last_active_at === "number" ? raw.last_active_at : undefined;

    if (dbLastActive === 0) {
      // Session explicitly signed out / reset
      return { session: null, isConfigured: true, reason: "session_expired" };
    }

    const effectiveLastActive = Math.max(dbLastActive ?? 0, tokenIssuedAt);
    if (
      effectiveLastActive > 0 &&
      now - effectiveLastActive > SESSION_IDLE_TIMEOUT_MS
    ) {
      return { session: null, isConfigured: true, reason: "idle_timeout" };
    }

    const profile: AdminProfile = {
      id: snap.id,
      username: raw.username ?? null,
      full_name: raw.full_name,
      email: raw.email,
      email_verified: Boolean(raw.email_verified),
      email_verified_at: raw.email_verified_at ?? null,
      role: raw.role,
      designation: raw.designation ?? null,
      photo_url: raw.photo_url ?? null,
      permissions: resolveUserPermissions(raw.role, raw.permissions),
      session_version: dbSessionVersion,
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
        lastActiveAt: effectiveLastActive || now,
        expiresAt: tokenExpiresAt || now + SESSION_IDLE_TIMEOUT_MS,
      },
      isConfigured: true,
      reason: "ok",
    };
  } catch {
    return { session: null, isConfigured: true, reason: "unauthenticated" };
  }
});

export async function requireAdmin(
  allowedRoles?: AdminRole[]
): Promise<AdminSession> {
  const result = await getAdminSession();
  if (!result.isConfigured || !result.session) {
    const reasonParam =
      result.reason === "not_admin" ||
      result.reason === "inactive" ||
      result.reason === "idle_timeout" ||
      result.reason === "session_expired"
        ? `?reason=${result.reason}`
        : "";
    redirect(`/admin/login${reasonParam}`);
  }
  if (allowedRoles && !allowedRoles.includes(result.session.profile.role)) {
    redirect("/admin?error=forbidden");
  }
  return result.session;
}

export async function requirePermission(
  permission: AdminPermissionKey
): Promise<AdminSession> {
  const session = await requireAdmin();
  if (!hasPermission(session.profile, permission)) {
    redirect("/admin?error=forbidden");
  }
  return session;
}

export function isSuperAdmin(subject: PermissionSubject): boolean {
  return isSuperAdminSubject(subject);
}

export function canPublishDirectly(subject: PermissionSubject): boolean {
  return isSuperAdminSubject(subject);
}

export function canApproveContent(subject: PermissionSubject): boolean {
  return isSuperAdminSubject(subject);
}

export function canManageHero(subject: PermissionSubject): boolean {
  return hasPermission(subject, "hero");
}

export function canManageSiteConfig(subject: PermissionSubject): boolean {
  return hasPermission(subject, "settings");
}

export function canManageMembers(subject: PermissionSubject): boolean {
  return hasPermission(subject, "members");
}

export function canManageUsers(subject: PermissionSubject): boolean {
  return hasPermission(subject, "users");
}

export function canAccessNews(subject: PermissionSubject): boolean {
  return hasPermission(subject, "news");
}

export function canAccessNoticesPrograms(subject: PermissionSubject): boolean {
  return hasPermission(subject, "notices_programs");
}

export function canAccessGallery(subject: PermissionSubject): boolean {
  return hasPermission(subject, "gallery");
}

export function canAccessTicker(subject: PermissionSubject): boolean {
  return hasPermission(subject, "ticker");
}

export function canAccessMessages(subject: PermissionSubject): boolean {
  return hasPermission(subject, "messages");
}

export function canManageMembership(subject: PermissionSubject): boolean {
  return hasPermission(subject, "membership");
}

export function canAccessVoterList(subject: PermissionSubject): boolean {
  return hasPermission(subject, "voter_list");
}

export function canAccessTreasury(subject: PermissionSubject): boolean {
  return hasPermission(subject, "treasury");
}

export function isTreasurerRole(
  subject: Pick<AdminProfile, "role"> | AdminRole
): boolean {
  const role = typeof subject === "string" ? subject : subject.role;
  return role === "treasurer";
}

export function canViewSensitiveMembershipIdentity(
  subject: PermissionSubject
): boolean {
  return isSuperAdminSubject(subject);
}
