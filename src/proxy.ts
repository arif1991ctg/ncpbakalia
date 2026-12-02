import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  getFirebaseAdminConfig,
  getFirebaseClientConfig,
} from "@/lib/firebase/config";

export function proxy(request: NextRequest) {
  const isConfigured =
    getFirebaseAdminConfig().isConfigured &&
    getFirebaseClientConfig().isConfigured;

  if (!isConfigured) {
    return NextResponse.next();
  }

  const pathname = request.nextUrl.pathname;
  const sessionCookie = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;

  // Authoritative cryptographic verification & RBAC run in requireAdmin()
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")) {
    if (!sessionCookie) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
