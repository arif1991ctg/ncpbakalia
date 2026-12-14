import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import type { Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getFirebaseAdminConfig } from "./config";

function getOrInitAdminApp(): App | null {
  const cfg = getFirebaseAdminConfig();
  if (!cfg.isConfigured) {
    return null;
  }

  if (getApps().length > 0) {
    return getApp();
  }

  return initializeApp({
    credential: cert({
      projectId: cfg.projectId,
      clientEmail: cfg.clientEmail,
      privateKey: cfg.privateKey,
    }),
  });
}

export function getAdminFirestore(): Firestore | null {
  const app = getOrInitAdminApp();
  if (!app) return null;
  return getFirestore(app);
}

export async function getAdminAuth(): Promise<Auth | null> {
  const app = getOrInitAdminApp();
  if (!app) return null;
  const { getAuth } = await import("firebase-admin/auth");
  return getAuth(app);
}
