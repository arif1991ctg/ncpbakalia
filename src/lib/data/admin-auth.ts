import { redirect } from "next/navigation";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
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
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return { session: null, isConfigured: false, reason: "unconfigured" };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { session: null, isConfigured: false, reason: "unconfigured" };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { session: null, isConfigured: true, reason: "unauthenticated" };
  }

  const { data: profile, error: profileError } = await supabase
    .from("admin_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return { session: null, isConfigured: true, reason: "not_admin" };
  }

  const typedProfile = profile as AdminProfile;
  if (!typedProfile.is_active) {
    return { session: null, isConfigured: true, reason: "inactive" };
  }

  return {
    session: {
      userId: user.id,
      email: user.email ?? typedProfile.email,
      profile: typedProfile,
    },
    isConfigured: true,
    reason: "ok",
  };
}

export async function requireAdmin(allowedRoles?: AdminRole[]): Promise<AdminSession> {
  const result = await getAdminSession();
  if (!result.isConfigured || !result.session) {
    redirect("/admin/login");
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
