import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getDatabase } from 'firebase-admin/database';

function formatPrivateKey(key) {
  if (!key) return undefined;
  return key.replace(/\\n/g, '\n').trim();
}

function resolveDatabaseUrl(projectId) {
  const rawUrl =
    process.env.FIREBASE_DATABASE_URL ||
    process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL ||
    '';
  const cleaned = String(rawUrl).replace(/^["']|["']$/g, '').trim();
  if (cleaned) return cleaned;
  if (projectId) return `https://${projectId}-default-rtdb.firebaseio.com`;
  return undefined;
}

function getOrCreateAdminApp() {
  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  const databaseURL = resolveDatabaseUrl(projectId);

  if (getApps().length > 0) {
    return getApps()[0];
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = formatPrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  return initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey,
    }),
    ...(databaseURL ? { databaseURL } : {}),
  });
}

export const adminApp = getOrCreateAdminApp();
export const adminDb = adminApp ? getFirestore(adminApp) : null;
export const db = adminDb;

export function getAdminDb() {
  const app = adminApp || getOrCreateAdminApp();
  return app ? getFirestore(app) : null;
}

export function getAdminRtdb() {
  const app = adminApp || getOrCreateAdminApp();
  if (!app) return null;
  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  const url = resolveDatabaseUrl(projectId);
  return url ? getDatabase(app, url) : getDatabase(app);
}