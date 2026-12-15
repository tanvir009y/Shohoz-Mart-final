export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getAdminRtdb } from '@/lib/firebaseAdmin';

const FALLBACK_ADMIN_PASSWORD = 'hafiz';

export async function POST(request) {
  try {
    let password = '';
    try {
      const body = await request.json();
      password = String(body?.password ?? '').trim();
    } catch {
      password = '';
    }

    if (!password) {
      return NextResponse.json(
        { success: false, message: 'Password is required.' },
        { status: 400 }
      );
    }

    let expectedPassword = String(
      process.env.ADMIN_PASSWORD ||
      process.env.NEXT_PUBLIC_ADMIN_PASSWORD ||
      ''
    ).trim();

    if (!expectedPassword) {
      try {
        const rtdb = getAdminRtdb();
        if (rtdb) {
          const snap = await rtdb.ref('settings/admin').get();
          const val = snap.val();
          if (val?.password) {
            expectedPassword = String(val.password).trim();
          }
        }
      } catch {
        // fallback below
      }
    }

    if (!expectedPassword) {
      expectedPassword = FALLBACK_ADMIN_PASSWORD;
    }

    if (password === expectedPassword) {
      return NextResponse.json({ success: true, message: 'Authenticated' });
    }

    return NextResponse.json(
      { success: false, message: 'Incorrect password.' },
      { status: 401 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Authentication failed.' },
      { status: 500 }
    );
  }
}