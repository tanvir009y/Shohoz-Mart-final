import { NextResponse } from 'next/server';
import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

function getAdminDb() {
  if (!getApps().length) {
    const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const rawKey = process.env.FIREBASE_PRIVATE_KEY;

    if (clientEmail && rawKey) {
      initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey: rawKey.replace(/\\n/g, '\n'),
        }),
      });
    } else {
      initializeApp({ projectId });
    }
  }
  return getFirestore();
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const enteredPassword = String(body?.password || '').trim();

    if (!enteredPassword) {
      return NextResponse.json(
        { success: false, message: 'Password is required.' },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const snap = await db.collection('settings').doc('adminAuth').get();

    if (!snap.exists) {
      return NextResponse.json(
        {
          success: false,
          message: 'Admin password not configured in Firebase (settings/adminAuth).',
        },
        { status: 404 }
      );
    }

    const data = snap.data() || {};
    const storedPassword = String(data.password || '').trim();

    if (!storedPassword) {
      return NextResponse.json(
        { success: false, message: 'Password field missing in settings/adminAuth.' },
        { status: 500 }
      );
    }

    if (enteredPassword !== storedPassword) {
      return NextResponse.json(
        { success: false, message: 'Invalid admin password.' },
        { status: 401 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to verify password.' },
      { status: 500 }
    );
  }
}