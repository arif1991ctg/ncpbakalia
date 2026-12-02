import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirebaseClientConfig } from "./config";

let cachedApp: FirebaseApp | null = null;

export function getFirebaseBrowserApp(): FirebaseApp | null {
  const cfg = getFirebaseClientConfig();
  if (!cfg.isConfigured) return null;

  if (cachedApp) return cachedApp;
  cachedApp =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          apiKey: cfg.apiKey,
          authDomain: cfg.authDomain,
          projectId: cfg.projectId,
          storageBucket: cfg.storageBucket || undefined,
          appId: cfg.appId || undefined,
          messagingSenderId: cfg.messagingSenderId || undefined,
          measurementId: cfg.measurementId || undefined,
        });
  return cachedApp;
}

export function getFirebaseBrowserAuth(): Auth | null {
  const app = getFirebaseBrowserApp();
  if (!app) return null;
  return getAuth(app);
}
