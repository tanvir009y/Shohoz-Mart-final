export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getAdminRtdb } from '@/lib/firebaseAdmin';

export async function PUT(req, { params }) {
  try {
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json({ success: false, error: 'Realtime Database not configured' }, { status: 500 });
    }

    const { id } = await params;
    const body = await req.json();
    const itemRef = rtdb.ref(`areas/${id}`);
    const existingSnap = await itemRef.get();

    if (!existingSnap.exists()) {
      return NextResponse.json({ success: false, error: 'Area not found' }, { status: 404 });
    }

    const existing = existingSnap.val() || {};
    const charge =
      body.charge !== undefined
        ? Number(body.charge)
        : body.deliveryCharge !== undefined
        ? Number(body.deliveryCharge)
        : Number(existing.charge ?? existing.deliveryCharge ?? 0);
    const priority = body.priority !== undefined ? Number(body.priority) : Number(existing.priority ?? 999);

    const updatedData = {
      name: body.name !== undefined ? String(body.name).trim() : existing.name,
      district: body.district !== undefined ? String(body.district).trim() : (existing.district || 'Dhaka'),
      charge: Number.isFinite(charge) ? charge : 0,
      deliveryCharge: Number.isFinite(charge) ? charge : 0,
      priority: Number.isFinite(priority) ? priority : 999,
      updatedAt: new Date().toISOString(),
    };

    await itemRef.update(updatedData);
    return NextResponse.json({ success: true, data: { id, ...existing, ...updatedData } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to update area' }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json({ success: false, error: 'Realtime Database not configured' }, { status: 500 });
    }

    const { id } = await params;
    await rtdb.ref(`areas/${id}`).remove();
    return NextResponse.json({ success: true, message: 'Area deleted' });
  } catch (error) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to delete area' }, { status: 500 });
  }
}