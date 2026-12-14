import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

function formatPrivateKey(key) {
  if (!key) return undefined;
  return key.replace(/\\n/g, '\n').trim();
}

function getOrCreateAdminApp() {
  if (getApps().length > 0) {
    return getApps()[0];
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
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
  });
}

export const adminApp = getOrCreateAdminApp();
export const adminDb = adminApp ? getFirestore(adminApp) : null;
export const db = adminDb;

export function getAdminDb() {
  const app = adminApp || getOrCreateAdminApp();
  return app ? getFirestore(app) : null;
}