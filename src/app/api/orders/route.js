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
    const snap = await rtdb.ref('orders').get();
    const val = snap.val();
    const list = val && typeof val === 'object'
      ? Object.entries(val)
          .map(([id, item]) => ({ id, ...(item || {}) }))
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      : [];
    return NextResponse.json({ success: true, data: list });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch orders', data: [] },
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
    const items = Array.isArray(body?.items) ? body.items : [];
    const nowIso = new Date().toISOString();
    const invoiceNumber = body?.invoiceNumber || `SM-${Date.now().toString().slice(-6)}`;

    const docData = {
      ...body,
      invoiceNumber,
      items,
      status: body?.status || 'pending',
      createdAt: body?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const newRef = rtdb.ref('orders').push();
    await newRef.set(docData);

    return NextResponse.json({
      success: true,
      id: newRef.key,
      invoiceNumber,
      data: { id: newRef.key, ...docData },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create order.' },
      { status: 500 }
    );
  }
}