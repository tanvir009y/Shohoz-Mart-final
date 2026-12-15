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
    const snap = await rtdb.ref('coupons').get();
    const val = snap.val();
    const list = val && typeof val === 'object'
      ? Object.entries(val).map(([id, item]) => ({ id, ...(item || {}) }))
      : [];
    return NextResponse.json({ success: true, data: list });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch coupons', data: [] },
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
    const code = String(body?.code || '').trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ success: false, error: 'Coupon code is required.' }, { status: 400 });
    }

    const docData = {
      code,
      type: body?.type || 'percent',
      value: Number(body?.value || 0),
      minOrderAmount: Number(body?.minOrderAmount || 0),
      createdAt: new Date().toISOString(),
    };

    const newRef = rtdb.ref('coupons').push();
    await newRef.set(docData);

    return NextResponse.json({
      success: true,
      id: newRef.key,
      data: { id: newRef.key, ...docData },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create coupon.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json({ success: false, error: 'Realtime Database not configured' }, { status: 500 });
    }

    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json({ success: false, error: 'Coupon id is required' }, { status: 400 });
    }

    await rtdb.ref(`coupons/${id}`).remove();
    return NextResponse.json({ success: true, message: 'Coupon deleted' });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete coupon.' },
      { status: 500 }
    );
  }
}