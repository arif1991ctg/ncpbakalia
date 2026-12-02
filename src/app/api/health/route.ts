import { connection, NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/firebase/admin";
import {
  getFirebaseAdminConfig,
  getFirebaseClientConfig,
} from "@/lib/firebase/config";
import { getCloudinaryConfig } from "@/lib/cloudinary/config";

export async function GET() {
  await connection();

  const fbAdmin = getFirebaseAdminConfig();
  const fbClient = getFirebaseClientConfig();
  const cloudinary = getCloudinaryConfig();

  if (!fbAdmin.isConfigured) {
    return NextResponse.json(
      {
        ok: true,
        firestore: "unconfigured",
        firebaseAuthClient: fbClient.isConfigured ? "configured" : "unconfigured",
        cloudinary: cloudinary.isConfigured ? "configured" : "unconfigured",
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  }

  const db = getAdminFirestore();
  if (!db) {
    return NextResponse.json(
      { ok: false, firestore: "client_unavailable" },
      { status: 500 }
    );
  }

  try {
    await db.collection("site_settings").doc("main").get();
    return NextResponse.json(
      {
        ok: true,
        firestore: "connected",
        firebaseAuthClient: fbClient.isConfigured ? "configured" : "unconfigured",
        cloudinary: cloudinary.isConfigured ? "configured" : "unconfigured",
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        firestore: "error",
        message: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 503 }
    );
  }
}
