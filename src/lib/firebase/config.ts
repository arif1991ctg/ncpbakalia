export function getFirebaseClientConfig() {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() ?? "";
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ?? "";
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ?? "";
  const storageBucket =
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ?? "";
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() ?? "";
  const messagingSenderId =
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? "";
  const measurementId =
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?.trim() ?? "";

  const isPlaceholder =
    !apiKey ||
    !authDomain ||
    !projectId ||
    apiKey.includes("your-firebase") ||
    projectId.includes("your-firebase");

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    appId,
    messagingSenderId,
    measurementId,
    isConfigured: Boolean(apiKey && authDomain && projectId && !isPlaceholder),
  };
}

export function getFirebaseAdminConfig() {
  const projectId =
    (process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)?.trim() ?? "";
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() ?? "";
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY ?? "";
  const unquotedPrivateKey = rawPrivateKey
    .trim()
    .replace(/^(['"])([\s\S]*)\1$/, "$2");
  const privateKey = unquotedPrivateKey.replace(/\\n/g, "\n").trim();

  const isPlaceholder =
    !projectId ||
    !clientEmail ||
    !privateKey ||
    projectId.includes("your-firebase") ||
    clientEmail.includes("your-service-account") ||
    privateKey.includes("YOUR_PRIVATE_KEY");

  return {
    projectId,
    clientEmail,
    privateKey,
    isConfigured: Boolean(projectId && clientEmail && privateKey && !isPlaceholder),
  };
}

export const ADMIN_SESSION_COOKIE = "ncp_admin_session";
export const ADMIN_PRESENCE_COOKIE = "ncp_has_session";
