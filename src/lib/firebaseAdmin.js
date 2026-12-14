import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

function formatPrivateKey(key) {
if (!key) return undefined;
return key.replace(/\\n/g, '\n').trim();
}

function createAdminApp() {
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

export const adminApp = createAdminApp();
export const adminDb = adminApp ? getFirestore(adminApp) : null;

export function getAdminDb() {
const app = adminApp || createAdminApp();
return app ? getFirestore(app) : null;
}