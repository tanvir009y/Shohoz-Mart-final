export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getAdminRtdb } from '@/lib/firebaseAdmin';

export async function GET() {
  try {
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json({ success: true, data: [] });
    }
    const snap = await rtdb.ref('areas').get();
    const val = snap.val();
    const list = val && typeof val === 'object'
      ? Object.entries(val).map(([id, item]) => ({ id, ...(item || {}) }))
      : [];
    return NextResponse.json({ success: true, data: list });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch areas', data: [] },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json(
        { success: false, error: 'Realtime Database connection is not configured.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const name = String(body?.name || '').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'Area name is required.' }, { status: 400 });
    }

    const charge = Number(body?.charge ?? body?.deliveryCharge ?? 0);
    const priority = Number(body?.priority ?? 999);

    const docData = {
      name,
      district: String(body?.district || 'Dhaka').trim() || 'Dhaka',
      charge: Number.isFinite(charge) ? charge : 0,
      deliveryCharge: Number.isFinite(charge) ? charge : 0,
      priority: Number.isFinite(priority) ? priority : 999,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const newRef = rtdb.ref('areas').push();
    await newRef.set(docData);

    return NextResponse.json({
      success: true,
      id: newRef.key,
      data: { id: newRef.key, ...docData },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create area.' },
      { status: 500 }
    );
  }
}