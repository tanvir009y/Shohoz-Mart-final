export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { getAdminRtdb } from '@/lib/firebaseAdmin';

export async function PATCH(req, { params }) {
  try {
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json({ success: false, error: 'Realtime Database not configured' }, { status: 500 });
    }

    const { id } = await params;
    const body = await req.json();
    const itemRef = rtdb.ref(`orders/${id}`);
    const existingSnap = await itemRef.get();

    if (!existingSnap.exists()) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const existing = existingSnap.val() || {};
    const nextItems = Array.isArray(body?.items) ? body.items : existing.items || [];

    const subtotal = nextItems.reduce(
      (sum, it) =>
        sum +
        Math.max(0, Number(it.price || 0) - Number(it.discount || 0)) *
          Math.max(1, Number(it.qty || 1)),
      0
    );
    const discount = Number(body?.extraDiscount ?? body?.couponDiscount ?? existing.extraDiscount ?? existing.couponDiscount ?? 0);
    const deliveryCharge = Number(body?.deliveryCharge ?? existing.deliveryCharge ?? 0);
    const grandTotal =
      body?.grandTotal !== undefined
        ? Number(body.grandTotal)
        : Math.max(0, subtotal - discount + deliveryCharge);

    const nextStatus = body?.status !== undefined ? String(body.status) : existing.status;
    const deliveredAt =
      String(nextStatus || '').toLowerCase() === 'delivered'
        ? (existing.deliveredAt || new Date().toISOString())
        : existing.deliveredAt;

    const updatedData = {
      ...body,
      items: nextItems,
      status: nextStatus,
      subtotal,
      grandTotal,
      ...(deliveredAt ? { deliveredAt } : {}),
      updatedAt: new Date().toISOString(),
    };

    await itemRef.update(updatedData);
    return NextResponse.json({ success: true, data: { id, ...existing, ...updatedData } });
  } catch (error) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to update order' }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const rtdb = getAdminRtdb();
    if (!rtdb) {
      return NextResponse.json({ success: false, error: 'Realtime Database not configured' }, { status: 500 });
    }

    const { id } = await params;
    await rtdb.ref(`orders/${id}`).remove();
    return NextResponse.json({ success: true, message: 'Order deleted' });
  } catch (error) {
    return NextResponse.json({ success: false, error: error?.message || 'Failed to delete order' }, { status: 500 });
  }
}